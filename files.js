// 파일 올리기. 파일 저장소(유료) 대신 데이터베이스에 나눠 담는다.
import { newId } from "./store.js";
import { seal, encryptBytes, decryptBytes, toBase64, fromBase64 } from "./secret.js";
import { peek, remember, lockedCard, PRIVATE_FIELDS, checkPrivate } from "./vault.js";
import { h, state, nameOf, requireMe, openForm, head, toast, when } from "./ui.js";

const MAX_BYTES = 10 * 1024 * 1024;
const CHUNK = 700_000; // 문서 하나의 한도(1MiB)보다 작게
// 내려받을 때 그대로 두는 형식. 그 밖은 브라우저가 실행하지 않도록 일반 파일로 처리한다.
const SAFE_TYPES = /^(image\/(png|jpeg|gif|webp)|application\/pdf|audio\/|video\/)/;

const sizeText = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))}KB` : `${(n / 1024 / 1024).toFixed(1)}MB`);

async function upload(file, { password }) {
  const id = newId();
  let bytes = new Uint8Array(await file.arrayBuffer());
  const info = { name: file.name, type: file.type };
  let meta = { id, authorId: state.me, size: file.size, createdAt: Date.now() };
  if (password) {
    const { key, sealed } = await seal(password, info);
    const body = await encryptBytes(key, bytes);
    bytes = body.data;
    meta = { ...meta, locked: true, sealed, dataIv: body.iv };
  } else {
    meta = { ...meta, ...info };
  }
  const text = toBase64(bytes);
  const chunks = Math.max(1, Math.ceil(text.length / CHUNK));
  for (let i = 0; i < chunks; i++) {
    toast(`올리는 중 ${i + 1}/${chunks}`);
    await state.store.put("chunks", { id: `${id}-${i}`, fileId: id, i, data: text.slice(i * CHUNK, (i + 1) * CHUNK) });
  }
  // 조각이 모두 올라간 뒤에 목록에 올린다.
  await state.store.put("files", { ...meta, chunks });
  toast("파일을 올렸어요");
}

async function download(file, info, key) {
  toast("파일을 받는 중");
  const parts = (await state.store.fetch("chunks", "fileId", file.id)).sort((a, b) => a.i - b.i);
  if (parts.length !== file.chunks) { toast("파일 일부가 없어요. 다시 올려 주세요"); return; }
  let bytes = fromBase64(parts.map((p) => p.data).join(""));
  if (file.locked) bytes = await decryptBytes(key, file.dataIv, bytes);
  const type = SAFE_TYPES.test(info.type) ? info.type : "application/octet-stream";
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  h("a", { href: url, download: info.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function remove(file) {
  const parts = await state.store.fetch("chunks", "fileId", file.id);
  for (const p of parts) await state.store.remove("chunks", p.id);
  await state.store.remove("files", file.id);
}

const failed = (error) => { console.error(error); toast("실패했어요. 인터넷을 확인해 주세요"); };

function uploadForm() {
  if (!requireMe()) return;
  const input = h("input", { type: "file", id: "file-input" });
  openForm({
    title: "파일 올리기",
    saveLabel: "올리기",
    fields: [{ key: "file", label: "파일 (10MB 이하)", type: "node", node: input, read: () => input.files[0] }, ...PRIVATE_FIELDS()],
    async onSave(v) {
      if (!v.file) return "파일을 골라 주세요.";
      if (v.file.size > MAX_BYTES) return "10MB 이하 파일만 올릴 수 있어요.";
      const wrong = checkPrivate(v);
      if (wrong) return wrong;
      upload(v.file, { password: v.private ? v.password : "" }).catch(failed);
    },
  });
}

export function fileSection() {
  const list = [...state.data.files].sort((a, b) => b.createdAt - a.createdAt);
  return [
    head("파일", "+ 파일", uploadForm),
    ...list.map((file) => {
      const secret = file.locked ? peek(file) : null;
      if (file.locked && !secret) return lockedCard(file, "파일", () => remove(file).catch(failed));
      const info = file.locked ? secret.value : file;
      return h("article", { className: "card file" },
        h("span", { className: "file-ext", ariaHidden: "true" }, (info.name.split(".").pop() || "?").slice(0, 4)),
        h("div", { className: "grow" },
          h("p", { className: "title" }, info.name, file.locked && " 🔓"),
          h("p", { className: "memo" }, `${sizeText(file.size)}, ${nameOf(file.authorId)}, ${when(file.createdAt)}`)),
        h("button", { type: "button", className: "btn ghost", onclick: () => download(file, info, secret?.key).catch(failed) }, "받기"),
        file.authorId === state.me && h("button", { type: "button", className: "edit", onclick: () => confirm("삭제할까요?") && remove(file).catch(failed) }, "삭제"));
    }),
    ...(list.length ? [] : [h("p", { className: "empty" }, "게임판, 노래 목록 같은 파일을 올려 두세요.")]),
  ];
}
