// 장면 맞추기에 쓸 사진 올리기. 여행방에만 저장하고, 크기를 줄이면서 위치정보를 지운다.
import { newId } from "./store.js";
import { shrink } from "./photos.js";
import { h, state, openForm, requireMe, toast } from "./ui.js";

/** 사진을 여러 장 골라 한 장마다 작품 제목을 적는다. */
export function addStills() {
  if (!requireMe()) return;
  let rows = [];
  const list = h("div", {});
  const input = h("input", { type: "file", accept: "image/*", multiple: true, id: "still-input" });
  input.onchange = () => {
    rows.forEach((r) => URL.revokeObjectURL(r.url));
    rows = [...input.files].map((file) => ({
      file,
      url: URL.createObjectURL(file),
      title: h("input", { type: "text", maxLength: 80, placeholder: "작품 제목 (다른 정답은 쉼표로)", ariaLabel: "작품 제목" }),
    }));
    list.replaceChildren(...rows.map((r) => h("div", { className: "still-row" }, h("img", { src: r.url, alt: "" }), r.title)));
  };
  openForm({
    title: "장면 사진 올리기",
    saveLabel: "올리기",
    fields: [{ type: "node", key: "stills", label: "사진 (여러 장 가능, 제목 글자가 없는 것)", node: h("div", {}, input, list), read: () => rows }],
    async onSave() {
      if (!rows.length) return "사진을 골라 주세요.";
      if (rows.some((r) => !r.title.value.trim())) return "사진마다 작품 제목을 적어 주세요.";
      let done = 0;
      // 올라간 것은 목록에서 빼서, 실패한 뒤 다시 눌러도 두 번 올라가지 않게 한다.
      for (const row of [...rows]) {
        toast(`사진 올리는 중 ${done + 1}`);
        try {
          await state.store.put("stills", { id: newId(), authorId: state.me, title: row.title.value.trim(), src: await shrink(row.file), createdAt: Date.now() });
        } catch (error) {
          console.error(error);
          return `${done}장 올렸고 나머지는 실패했어요. 다시 눌러 주세요.`;
        }
        done += 1;
        URL.revokeObjectURL(row.url);
        row.title.parentElement.remove();
        rows = rows.filter((r) => r !== row);
      }
      toast(`${done}장 올렸어요`);
    },
  });
}
