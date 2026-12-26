// 사진 공유. 파일 저장소(유료 요금제) 대신, 줄인 사진을 데이터베이스에 저장한다.
import { newId } from "./store.js";
import { $, h, state, nameOf, requireMe, head, toast, when } from "./ui.js";

const MAX_CHARS = 700_000; // 문서 하나의 한도(1MiB)보다 여유 있게

/** 긴 변을 줄여 JPEG 로 다시 만든다. 다시 만들면서 위치 정보(EXIF)도 빠진다. */
export async function shrink(file) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[1280, 0.8], [1280, 0.65], [1024, 0.65], [800, 0.6], [640, 0.5]]) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = h("canvas", { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL("image/jpeg", quality);
    if (src.length <= MAX_CHARS) return src;
  }
  throw new Error("사진이 너무 커요");
}

const picker = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, id: "photo-input" });
picker.onchange = async () => {
  const files = [...picker.files];
  picker.value = "";
  let done = 0;
  for (const file of files) {
    toast(`사진 올리는 중 ${done + 1}/${files.length}`);
    try {
      await state.store.put("photos", { id: newId(), authorId: state.me, src: await shrink(file), createdAt: Date.now() });
      done += 1;
    } catch (error) {
      console.error(error);
    }
  }
  toast(done === files.length ? `${done}장 올렸어요` : `${done}장 올림 · ${files.length - done}장 실패`);
};

function view(photo) {
  const dialog = $("dialog");
  dialog.replaceChildren(
    h("img", { src: photo.src, alt: "", className: "full" }),
    h("p", { className: "memo" }, `${nameOf(photo.authorId)} · ${when(photo.createdAt)}`),
    h("div", { className: "actions" },
      h("button", {
        type: "button", className: "btn danger",
        onclick: async () => { if (confirm("이 사진을 지울까요?")) { dialog.close(); await state.store.remove("photos", photo.id); } },
      }, "삭제"),
      h("a", { className: "btn ghost", href: photo.src, download: `trip-${photo.id}.jpg` }, "저장"),
      h("button", { type: "button", className: "btn", onclick: () => dialog.close() }, "닫기")));
  dialog.showModal();
}

export function renderPhotos() {
  const photos = [...state.data.photos].sort((a, b) => b.createdAt - a.createdAt);
  $("view-photo").replaceChildren(
    head("사진 공유", "+ 사진", () => requireMe() && picker.click()),
    picker,
    h("div", { className: "grid" }, photos.map((p) =>
      h("button", { type: "button", onclick: () => view(p), ariaLabel: `${nameOf(p.authorId)}의 사진` },
        // 데이터 주소의 사진만 보여 준다(외부 주소는 무시).
        h("img", { src: String(p.src).startsWith("data:image/") ? p.src : "", alt: "", loading: "lazy" })))),
    ...(photos.length ? [] : [h("p", { className: "empty" }, "여행 사진을 올려 주세요. 올릴 때 크기를 줄여 저장하니 원본은 각자 보관하세요.")]));
}
