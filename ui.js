// 화면들이 함께 쓰는 상태와 도우미.
import { newId } from "./store.js";

export const state = {
  data: { members: [], plans: [], places: [], polls: [], expenses: [], posts: [], comments: [], photos: [], games: [], penalties: [], files: [], missions: [], scores: [] },
  store: null,
  me: readLocal("som-trip-me-v2"),
  rerender: () => {},
};

export const $ = (id) => document.getElementById(id);
export const won = (n) => `${n.toLocaleString("ko-KR")}원`;

/** 사용자 입력은 항상 텍스트 노드로만 넣는다(HTML 해석 없음). */
export function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false && c !== ""));
  return el;
}

export function readLocal(key) { try { return localStorage.getItem(key); } catch { return null; } }
export function writeLocal(key, value) { try { localStorage.setItem(key, value); } catch { /* 무시 */ } }

/** 열려 있는 창 위에도 알림이 보이도록 옮긴다. */
const topLayer = () => ($("dialog").open ? $("dialog") : $("stage").open ? $("stage") : document.body);

let toastBox = null;
export function toast(message) {
  // 창을 비우면 그 안에 옮겨 둔 알림도 문서에서 빠지므로, 요소를 붙들어 두고 다시 붙인다.
  toastBox ??= $("toast");
  topLayer().append(toastBox);
  toastBox.textContent = message;
  toastBox.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toastBox.classList.remove("show"), 1900);
}

export async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { prompt("아래 내용을 복사하세요", text); }
}

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id));
export const members = () => [...state.data.members].sort(byOrder);
export const member = (id) => state.data.members.find((m) => m.id === id);
export const nameOf = (id) => member(id)?.name ?? "(알 수 없음)";

export function setMe(id) {
  state.me = id;
  writeLocal("som-trip-me-v2", id);
  state.rerender();
}

/** 글·투표·사진처럼 이름이 필요한 일을 하기 전에 확인한다. */
export function requireMe() {
  if (member(state.me)) return true;
  pickMe();
  return false;
}

export function pickMe() {
  const dialog = $("dialog");
  dialog.replaceChildren(
    h("h2", { tabIndex: -1, autofocus: true }, "이 휴대폰은 누구 것인가요?"),
    h("div", { className: "people" }, members().map((m) =>
      h("button", { type: "button", className: m.id === state.me ? "person on" : "person", onclick: () => { dialog.close(); setMe(m.id); } }, m.name))),
    h("div", { className: "actions" },
      h("button", { type: "button", className: "btn ghost", onclick: () => dialog.close() }, "닫기"),
      h("button", { type: "button", className: "btn", onclick: () => { dialog.close(); memberForm(undefined, true); } }, "+ 내 이름 추가")));
  dialog.showModal();
}

/** asMe: "내 이름 추가"로 들어온 경우에만 이 휴대폰의 이름으로 지정한다. */
export function memberForm(target, asMe = false) {
  openForm({
    title: target ? "팀원 수정" : "팀원 추가",
    fields: [
      { key: "name", label: "이름 또는 별명", value: target?.name, maxLength: 12, required: true },
      { key: "role", label: "직책 (예: 수송국장)", value: target?.role, maxLength: 20 },
      { key: "task", label: "맡은 일·준비물", type: "textarea", value: target?.task },
    ],
    async onSave(v) {
      if (!v.name) return "이름을 입력해 주세요.";
      if (state.data.members.some((m) => m.name === v.name && m.id !== target?.id)) return "같은 이름이 이미 있어요.";
      const id = target?.id ?? newId();
      await state.store.put("members", { id, ...v, ready: target?.ready ?? false, order: target?.order ?? Date.now() });
      if (asMe && !target) setMe(id);
    },
    onDelete: target && (async () => {
      const used = state.data.expenses.some((e) => e.payer === target.id || e.participants.includes(target.id));
      if (used) { toast("지출 내역에 있는 사람은 지울 수 없어요"); return; }
      await state.store.remove("members", target.id);
    }),
  });
}

/**
 * fields: { key, label, type, value, options, required }
 * onSave 가 문자열을 돌려주면 오류로 보여 주고 창을 닫지 않는다.
 */
export function openForm({ title, fields, onSave, onDelete, saveLabel = "저장" }) {
  const dialog = $("dialog");
  const inputs = {};
  const error = h("p", { className: "error", hidden: true });

  const rows = fields.map((f) => {
    if (f.type === "node") {
      inputs[f.key] = f.read;
      return h("div", { className: "field" }, f.label, f.node);
    }
    if (f.type === "checkbox") {
      const box = h("input", { type: "checkbox", name: f.key, checked: Boolean(f.value) });
      inputs[f.key] = () => box.checked;
      return h("label", { className: "toggle" }, box, f.label);
    }
    if (f.type === "checks") {
      const boxes = f.options.map(([value]) => h("input", { type: "checkbox", value, checked: f.value.includes(value) }));
      inputs[f.key] = () => boxes.filter((b) => b.checked).map((b) => b.value);
      return h("fieldset", {}, h("legend", {}, f.label),
        h("div", { className: "checks" }, boxes.map((b, i) => h("label", {}, b, ` ${f.options[i][1]}`))));
    }
    let input;
    if (f.type === "select") {
      input = h("select", {}, f.options.map(([value, label]) => h("option", { value }, label)));
    } else if (f.type === "textarea") {
      input = h("textarea", { rows: f.rows || 3, maxLength: f.maxLength || 500 });
    } else {
      input = h("input", { type: f.type || "text" });
      if (input.type === "text" || input.type === "password") input.maxLength = f.maxLength || 80;
      if (input.type === "number") Object.assign(input, { min: 1, max: 100000000, step: 1, inputMode: "numeric" });
    }
    input.value = f.value ?? "";
    input.required = Boolean(f.required);
    input.name = f.key;
    if (f.placeholder) input.placeholder = f.placeholder;
    if (f.onInput) input.oninput = () => f.onInput(input.value, (key, value) => { const el = dialog.querySelector(`[name=${key}]`); if (el && value) el.value = value; });
    inputs[f.key] = () => (f.type === "password" ? input.value : input.value.trim());
    return h("label", { className: "field" }, f.label, input);
  });

  const form = h("form", {},
    h("h2", {}, title), rows, error,
    h("div", { className: "actions" },
      onDelete && h("button", {
        type: "button", className: "btn danger",
        onclick: async () => { if (confirm("삭제할까요?")) { dialog.close(); await onDelete(); } },
      }, "삭제"),
      h("button", { type: "button", className: "btn ghost", onclick: () => dialog.close() }, "취소"),
      h("button", { type: "submit", className: "btn" }, saveLabel)));

  form.onsubmit = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(inputs).map(([k, get]) => [k, get()]));
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true; // 두 번 눌려 두 번 저장되지 않게
    const message = await onSave(values).finally(() => { submit.disabled = false; });
    if (message) { error.textContent = message; error.hidden = false; } else dialog.close();
  };

  dialog.replaceChildren(form);
  dialog.showModal();
}

export const head = (title, label, onclick) =>
  h("div", { className: "head" }, h("h2", {}, title),
    label && h("button", { type: "button", className: "btn", onclick }, label));
export const editButton = (onclick) => h("button", { type: "button", className: "edit", onclick }, "수정");

/** 한 탭 안에서 두 화면을 오가는 버튼. */
export const segmented = (items, current, onPick) =>
  h("div", { className: "segmented" }, items.map(([key, label]) =>
    h("button", { type: "button", ariaPressed: String(key === current), onclick: () => onPick(key) }, label)));

export function when(ms) {
  return new Date(ms).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" });
}

/** 게임처럼 화면 전체를 쓰는 창. refresh 를 정해 두면 데이터가 바뀔 때 다시 그린다. */
export function openStage(title, body, onClose) {
  const stage = $("stage");
  stage.replaceChildren(
    h("header", {}, h("h2", {}, title), h("button", { type: "button", ariaLabel: "닫기", onclick: () => stage.close() }, "✕")),
    body);
  stage.refresh = null;
  stage.onclose = () => { stage.refresh = null; onClose?.(); stage.replaceChildren(); };
  stage.showModal();
  return stage;
}

/** 지금 어느 이름으로 올라가는지 보여 주고 바로 바꿀 수 있게 한다. */
export const whoAmI = (tail = "이름으로 올라가요") => h("p", { className: "who" },
  h("span", {}, member(state.me) ? h("b", {}, member(state.me).name) : "이름을 고르면", member(state.me) ? ` ${tail}` : " 올릴 수 있어요"),
  h("button", { type: "button", onclick: () => { document.getElementById("dialog").close(); pickMe(); } }, member(state.me) ? "내가 아니에요" : "이름 고르기"));
