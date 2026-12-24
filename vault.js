// 비공개 항목의 잠금 화면. 연 내용은 이 창이 열려 있는 동안만 메모리에 둔다.
import { unseal } from "./secret.js";
import { h, state, openForm, nameOf } from "./ui.js";

const opened = new Map();
const keyOf = (item) => `${item.id}:${item.sealed.data}`;

export const peek = (item) => opened.get(keyOf(item)) ?? null;
export const remember = (item, value, key, password) => opened.set(keyOf(item), { value, key, password });
export const forget = (item) => opened.delete(keyOf(item));

export function unlock(item, after, onDelete) {
  openForm({
    onDelete,
    title: "비공개 내용 열기",
    saveLabel: "열기",
    fields: [{ key: "password", label: "암호", type: "password", required: true }],
    async onSave({ password }) {
      const result = await unseal(password, item.sealed);
      if (!result) return "암호가 달라요.";
      remember(item, result.value, result.key, password);
      state.rerender();
      await after?.(password);
    },
  });
}

/** 잠긴 항목 자리에 보여 주는 카드. 글쓴이는 암호를 잊었을 때 지울 수 있다. */
export function lockedCard(item, label, onRemove) {
  return h("article", { className: "card locked" },
    h("span", { className: "lock-badge", ariaHidden: "true" }, "🔒"),
    h("div", { className: "grow" },
      h("p", { className: "title" }, `비공개 ${label}`),
      h("p", { className: "memo" }, `${nameOf(item.authorId)} 님이 올림`)),
    h("button", { type: "button", className: "btn ghost", onclick: () => unlock(item) }, "열기"),
    item.authorId === state.me && h("button", { type: "button", className: "edit", onclick: () => confirm("삭제할까요?") && onRemove() }, "삭제"));
}

export const PRIVATE_FIELDS = (password = "", on = false) => [
  { key: "private", label: "비공개로 올리기", type: "checkbox", value: on },
  { key: "password", label: "암호 (비공개일 때, 4자 이상)", type: "password", value: password },
];
export const checkPrivate = (v) => (v.private && v.password.length < 4 ? "비공개 암호는 4자 이상으로 정해 주세요." : null);
