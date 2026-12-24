// 레크레이션. 암호를 넣어야 화면이 열린다.
// 주의: 화면을 가리는 용도다. 사이트 코드와 데이터는 초대 링크가 있으면 볼 수 있다.
import { newId } from "./store.js";
import { $, h, state, byOrder, openForm, head, editButton, toast } from "./ui.js";

const PASS_HASH = "b37d71fcc8c265808c38b0028e700447738bdc762c3691b26535fb1f971a5483";
const KEY = "som-trip-rec";
let spinning = false;
let result = "";

const isOpen = () => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } };
const setOpen = (on) => { try { if (on) sessionStorage.setItem(KEY, "1"); else sessionStorage.removeItem(KEY); } catch { /* 무시 */ } };

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

function confetti() {
  const box = h("div", { className: "confetti", ariaHidden: "true" });
  for (let i = 0; i < 36; i++) {
    const piece = h("i");
    piece.style.cssText = `left:${Math.random() * 100}%;background:hsl(${i * 47},85%,60%);animation-delay:${Math.random() * .4}s`;
    box.append(piece);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 2200);
}

function lockScreen() {
  const input = h("input", { type: "password", placeholder: "암호", autocomplete: "off", ariaLabel: "레크레이션 암호" });
  const form = h("form", { className: "card lock" },
    h("p", { className: "lock-icon" }, "🔒"),
    h("p", { className: "title" }, "레크레이션은 암호가 필요해요"),
    input, h("button", { type: "submit", className: "btn wide" }, "열기"));
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (await sha256(input.value.trim().normalize("NFC")) !== PASS_HASH) {
      toast("암호가 달라요");
      form.classList.remove("shake");
      void form.offsetWidth;
      form.classList.add("shake");
      return;
    }
    setOpen(true);
    renderRec();
    confetti();
  };
  return form;
}

function gameForm(game) {
  openForm({
    title: game ? "레크레이션 수정" : "레크레이션 올리기",
    fields: [
      { key: "name", label: "이름", value: game?.name, required: true },
      { key: "rule", label: "진행 방법", type: "textarea", rows: 4, value: game?.rule },
      { key: "supplies", label: "준비물", value: game?.supplies },
    ],
    async onSave(v) {
      if (!v.name) return "이름을 입력해 주세요.";
      await state.store.put("games", { id: game?.id ?? newId(), order: game?.order ?? Date.now(), ...v });
    },
    onDelete: game && (() => state.store.remove("games", game.id)),
  });
}

function penaltyForm(penalty) {
  openForm({
    title: penalty ? "벌칙 수정" : "벌칙 추가",
    fields: [{ key: "text", label: "벌칙", value: penalty?.text, maxLength: 40, required: true }],
    async onSave(v) {
      if (!v.text) return "벌칙을 입력해 주세요.";
      await state.store.put("penalties", { id: penalty?.id ?? newId(), order: penalty?.order ?? Date.now(), text: v.text });
    },
    onDelete: penalty && (() => state.store.remove("penalties", penalty.id)),
  });
}

/** 벌칙 이름이 빠르게 바뀌다가 점점 느려지며 하나에서 멈춘다. */
function spin() {
  const list = state.data.penalties.map((p) => p.text);
  if (spinning || !list.length) return;
  spinning = true;
  const pick = crypto.getRandomValues(new Uint32Array(1))[0] % list.length;
  const steps = list.length * 3 + pick;
  let i = 0;
  const step = () => {
    result = list[i % list.length];
    const el = $("slot");
    if (el) { el.textContent = result; el.classList.toggle("landed", i === steps); }
    if (i++ < steps) setTimeout(step, 50 + 300 * (i / steps) ** 3);
    else spinning = false;
  };
  step();
}

export function renderRec() {
  const view = $("view-rec");
  if (!isOpen()) { view.replaceChildren(lockScreen()); return; }
  view.replaceChildren(
    head("레크레이션", "+ 올리기", () => gameForm()),
    ...[...state.data.games].sort(byOrder).map((g) => h("article", { className: "card game" },
      h("div", { className: "row" },
        h("div", { className: "grow" },
          h("p", { className: "title" }, `🎲 ${g.name}`),
          g.rule && h("p", { className: "memo" }, g.rule),
          g.supplies && h("p", { className: "memo" }, `준비물: ${g.supplies}`)),
        editButton(() => gameForm(g))))),
    head("벌칙 뽑기", "+ 벌칙", () => penaltyForm()),
    h("div", { className: "card" },
      h("p", { className: "slot", id: "slot" }, result || "누가 걸릴까?"),
      h("button", { type: "button", className: "btn wide", onclick: spin }, "돌리기"),
      h("div", { className: "people" }, [...state.data.penalties].sort(byOrder).map((p) =>
        h("button", { type: "button", className: "person", onclick: () => penaltyForm(p) }, p.text)))),
    h("button", { type: "button", className: "btn ghost wide", onclick: () => { setOpen(false); renderRec(); } }, "다시 잠그기"));
}
