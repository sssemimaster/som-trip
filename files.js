// 첨부 파일. 파일 저장소(유료) 대신 데이터베이스에 나눠 담는다.
import { newId } from "./store.js";
import { seal, unseal, encryptBytes, decryptBytes, toBase64, fromBase64 } from "./secret.js";
import { peek, remember } from "./vault.js";
import { h, state, toast } from "./ui.js";

export const MAX_BYTES = 10 * 1024 * 1024;
const CHUNK = 700_000; // 문서 하나의 한도(1MiB)보다 작게
// 내려받을 때 그대로 두는 형식. 그 밖은 브라우저가 실행하지 않도록 일반 파일로 처리한다.
const SAFE_TYPES = /^(image\/(png|jpeg|gif|webp)|application\/pdf|audio\/|video\/)/;
const IMAGE = /^image\/(png|jpeg|gif|webp)$/;
const previews = new Map();

export const sizeText = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))}KB` : `${(n / 1024 / 1024).toFixed(1)}MB`);
export const filesOf = (postId) => state.data.files.filter((f) => f.postId === postId).sort((a, b) => a.createdAt - b.createdAt);
export const failed = (error) => { console.error(error); toast(error?.userMessage ?? "실패했어요. 인터넷을 확인해 주세요"); };

const PHOTO = /^image\/(jpeg|png|webp|heic|heif)$/;
const PHOTO_NAME = /\.(jpe?g|png|webp|heic|heif)$/i;
const MAX_PIXELS = 16_000_000; // 아이폰이 그릴 수 있는 크기 안쪽

/** 사진은 다시 그려 저장한다. 촬영 위치·기기 같은 정보(EXIF)가 빠진다. */
async function clean(file) {
  if (!PHOTO.test(file.type) && !PHOTO_NAME.test(file.name)) return file;
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (image.width * image.height)));
    const canvas = h("canvas", { width: Math.floor(image.width * scale), height: Math.floor(image.height * scale) });
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const want = /png/.test(file.type) ? "image/png" : "image/jpeg";
    const blob = await new Promise((done) => canvas.toBlob(done, want, 0.92));
    if (!blob) throw new Error("빈 사진");
    const name = file.name.replace(/\.[^.]*$/, "") + (want === "image/png" ? ".png" : ".jpg");
    return new File([blob], name, { type: want });
  } catch (cause) {
    const error = new Error("사진의 위치정보를 지울 수 없어 올리지 않았어요", { cause });
    error.userMessage = error.message;
    throw error;
  }
}

export async function upload(original, { postId, password }) {
  const file = await clean(original);
  const id = newId();
  let bytes = new Uint8Array(await file.arrayBuffer());
  const info = { name: file.name, type: file.type };
  let meta = { id, postId, authorId: state.me, size: file.size, createdAt: Date.now() };
  let key;
  if (password) {
    const locked = await seal(password, info);
    key = locked.key;
    const body = await encryptBytes(key, bytes);
    bytes = body.data;
    meta = { ...meta, locked: true, sealed: locked.sealed, dataIv: body.iv };
    remember(meta, info, key, password);
  } else {
    meta = { ...meta, ...info };
  }
  const text = toBase64(bytes);
  const chunks = Math.max(1, Math.ceil(text.length / CHUNK));
  for (let i = 0; i < chunks; i++) {
    toast(`${info.name} 올리는 중 ${i + 1}/${chunks}`);
    await state.store.put("chunks", { id: `${id}-${i}`, fileId: id, i, data: text.slice(i * CHUNK, (i + 1) * CHUNK) });
  }
  // 조각이 모두 올라간 뒤에 목록에 올린다.
  await state.store.put("files", { ...meta, chunks });
  toast("파일을 올렸어요");
}

/** 비공개 첨부의 이름을 푼다. */
export async function unlockFiles(postId, password) {
  for (const file of filesOf(postId)) {
    if (!file.locked || peek(file)) continue;
    const result = await unseal(password, file.sealed);
    if (result) remember(file, result.value, result.key, password);
  }
}

async function readBlob(file, info, key) {
  const parts = (await state.store.fetch("chunks", "fileId", file.id)).sort((a, b) => a.i - b.i);
  if (parts.length !== file.chunks) throw new Error("파일 조각이 모자람");
  let bytes = fromBase64(parts.map((p) => p.data).join(""));
  if (file.locked) bytes = await decryptBytes(key, file.dataIv, bytes);
  return new Blob([bytes], { type: SAFE_TYPES.test(info.type) ? info.type : "application/octet-stream" });
}

export async function removeFile(file) {
  const parts = await state.store.fetch("chunks", "fileId", file.id);
  for (const p of parts) await state.store.remove("chunks", p.id);
  await state.store.remove("files", file.id);
}

async function download(file, info, key) {
  toast("파일을 받는 중");
  const url = URL.createObjectURL(await readBlob(file, info, key));
  h("a", { href: url, download: info.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 사진은 글 안에 바로 보여 준다. */
function preview(file, info, key) {
  if (!previews.has(file.id)) {
    previews.set(file.id, readBlob(file, info, key).then((blob) => URL.createObjectURL(blob)));
    previews.get(file.id).catch(() => previews.delete(file.id));
  }
  const img = h("img", { className: "attach-image", alt: info.name });
  previews.get(file.id).then((url) => { img.src = url; }, failed);
  return img;
}

export function attachment(file) {
  const secret = file.locked ? peek(file) : null;
  if (file.locked && !secret) return h("p", { className: "memo" }, "🔒 잠긴 파일");
  const info = file.locked ? secret.value : file;
  return h("div", { className: "attach" },
    IMAGE.test(info.type) && preview(file, info, secret?.key),
    h("div", { className: "attach-row" },
      h("span", { className: "file-ext", ariaHidden: "true" }, (info.name.split(".").pop() || "?").slice(0, 4)),
      h("div", { className: "grow" }, h("p", { className: "title" }, info.name), h("p", { className: "memo" }, sizeText(file.size))),
      h("button", { type: "button", className: "btn ghost", onclick: () => download(file, info, secret?.key).catch(failed) }, "받기"),
      file.authorId === state.me && h("button", { type: "button", className: "edit", onclick: () => confirm("파일을 삭제할까요?") && removeFile(file).catch(failed) }, "삭제")));
}

/** 여러 파일 고르기. 너무 큰 파일이 있으면 problem() 이 알려 준다. */
export function filePicker() {
  const input = h("input", { type: "file", id: "file-input", multiple: true, ariaLabel: "첨부 파일" });
  return {
    node: input,
    read: () => [...input.files],
    problem: (files) => (files.some((f) => f.size > MAX_BYTES) ? "파일 하나는 10MB 이하여야 해요." : null),
  };
}
