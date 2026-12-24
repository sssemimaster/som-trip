// 레크레이션: 바로 하는 게임, 팀이 올리는 글과 파일, 벌칙 뽑기. 글과 파일은 비공개로 올릴 수 있다.
import { newId } from "./store.js";
import { seal } from "./secret.js";
import { peek, remember, forget, lockedCard, PRIVATE_FIELDS, checkPrivate } from "./vault.js";
import { fileSection } from "./files.js";
import { openHalli } from "./halli.js";
import { openMarble } from "./marble.js";
import { $, h, state, byOrder, nameOf, requireMe, openForm, head, editButton } from "./ui.js";

const BUILT_IN = ["seed-halli", "seed-marble"]; // 위의 큰 버튼으로 대신 보여 준다.
let spinning = false;
let result = "";

function gameForm(game, secret) {
  if (!requireMe()) return;
  const value = secret?.value ?? game ?? {};
  openForm({
    title: game ? "레크레이션 수정" : "레크레이션 올리기",
    fields: [
      { key: "name", label: "이름", value: value.name, required: true },
      { key: "rule", label: "진행 방법", type: "textarea", rows: 4, value: value.rule },
      { key: "supplies", label: "준비물", value: value.supplies },
      ...PRIVATE_FIELDS(secret?.password, Boolean(game?.locked)),
    ],
    async onSave(v) {
      if (!v.name) return "이름을 입력해 주세요.";
      const wrong = checkPrivate(v);
      if (wrong) return wrong;
      const base = { id: game?.id ?? newId(), order: game?.order ?? Date.now(), authorId: game?.authorId ?? state.me };
      const content = { name: v.name, rule: v.rule, supplies: v.supplies };
      if (game?.locked) forget(game);
      if (!v.private) return void await state.store.put("games", { ...base, ...content });
      const { key, sealed } = await seal(v.password, content);
      const item = { ...base, locked: true, sealed };
      remember(item, content, key, v.password);
      await state.store.put("games", item);
    },
    onDelete: game && (() => state.store.remove("games", game.id)),
  });
}

function gameCard(game) {
  const secret = game.locked ? peek(game) : null;
  if (game.locked && !secret) return lockedCard(game, "레크레이션", () => state.store.remove("games", game.id));
  const value = game.locked ? secret.value : game;
  return h("article", { className: "card game" },
    h("div", { className: "row" },
      h("div", { className: "grow" },
        h("p", { className: "title" }, value.name, game.locked && " 🔓"),
        value.rule && h("p", { className: "memo" }, value.rule),
        value.supplies && h("p", { className: "memo" }, `준비물: ${value.supplies}`),
        game.authorId && h("p", { className: "stamp-line" }, `${nameOf(game.authorId)} 님이 올림`)),
      editButton(() => gameForm(game, secret))),
    game.locked && h("button", { type: "button", className: "ready-btn", onclick: () => { forget(game); renderRec(); } }, "다시 잠그기"));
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
  const play = (cls, title, desc, art, open) => h("button", { type: "button", className: `play ${cls}`, onclick: open },
    h("span", { ariaHidden: "true" }, art), h("b", {}, title), h("small", {}, desc));
  $("view-rec").replaceChildren(
    h("div", { className: "head" }, h("h2", {}, "바로 하기")),
    h("div", { className: "plays" },
      play("halli-card", "할리갈리", "과일 5개면 종! 2~4명", "🔔", openHalli),
      play("marble-card", "주루마블", "빈칸은 다 같이 채우기", "🎲", openMarble)),
    head("레크레이션", "+ 올리기", () => gameForm()),
    ...[...state.data.games].filter((g) => !BUILT_IN.includes(g.id)).sort(byOrder).map(gameCard),
    ...(state.data.games.some((g) => !BUILT_IN.includes(g.id)) ? [] : [h("p", { className: "empty" }, "하고 싶은 게임을 올려 주세요. 비공개로도 올릴 수 있어요.")]),
    ...fileSection(),
    head("벌칙 뽑기", "+ 벌칙", () => penaltyForm()),
    h("div", { className: "card" },
      h("p", { className: "slot", id: "slot" }, result || "누가 걸릴까?"),
      h("button", { type: "button", className: "btn wide", onclick: spin }, "돌리기"),
      h("div", { className: "people" }, [...state.data.penalties].sort(byOrder).map((p) =>
        h("button", { type: "button", className: "person", onclick: () => penaltyForm(p) }, p.text)))));
}
