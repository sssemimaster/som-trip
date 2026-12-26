// 노래·장면 맞추기. DJ 한 사람이 유튜브 재생기로 틀고, 나머지가 맞힌다.
// 암호는 문제 목록을 미리 보지 않게 하는 가림막일 뿐이다(코드는 공개되어 있다).
import { SONGS } from "./songs.js";
import { SCENES } from "./scenes.js";
import { shuffle, confetti, buzz } from "./fx.js";
import { $, h, members, member, openForm, toast, readLocal, writeLocal } from "./ui.js";

const PIN = "1111";
const DECKS = {
  song: {
    items: SONGS, key: "som-trip-songs-v1", name: "노래 맞추기", icon: "🎵", unit: "곡",
    answer: "노래 제목", play: "▶ 여기서 전곡 틀기 (DJ)", next: "다음 곡",
    how: "운전하지 않는 사람이 DJ. DJ만 폰을 보고 노래를 틀고, 나머지가 맞혀요.",
  },
  scene: {
    items: SCENES, key: "som-trip-scenes-v1", name: "장면 맞추기", icon: "🎬", unit: "편",
    answer: "작품 제목", play: "▶ 장면 틀기 (DJ)", next: "다음 문제",
    how: "DJ가 자기 쪽으로 들고 틀어요. 영상 위 유튜브 제목이 사라지면 보여주고, 영상에 제목이 나오기 전에 정지!",
  },
};
const cache = {};
let typed = "";
let typedFor = null;

// 재생기는 화면을 다시 그려도 끊기지 않게, 새로 그려지는 영역 바깥(#quiz-player)에 둔다.
let playing = null;

/** keep 에 적은 문제 묶음을 틀고 있으면 그대로 둔다. */
export function stopPlayer(keep) {
  if (!playing || (keep && playing.startsWith(`${keep}:`))) return;
  playing = null;
  $("quiz-player").replaceChildren();
  $("quiz-player").hidden = true;
}

function play(name, item) {
  const dock = $("quiz-player");
  // 유튜브는 어느 사이트에서 트는지 알아야 재생해 준다. 초대 링크는 빼고 사이트 주소(origin)만 보낸다.
  dock.replaceChildren(h("iframe", {
    referrerPolicy: "strict-origin-when-cross-origin",
    allow: "autoplay; encrypted-media; picture-in-picture",
    allowFullscreen: true,
    title: "문제 재생기",
    src: `https://www.youtube-nocookie.com/embed/${item.video}?autoplay=1&playsinline=1&rel=0`,
  }));
  dock.hidden = false;
  playing = `${name}:${item.id}`;
  dock.scrollIntoView({ block: "nearest" });
}

/** 유튜브에 다녀오면 화면이 새로 열릴 수 있어 진행 상황을 이 휴대폰에 남긴다. */
function load(deck) {
  if (cache[deck.key]) return cache[deck.key];
  let saved = null;
  try { saved = JSON.parse(readLocal(deck.key)); } catch { /* 처음부터 */ }
  saved ??= { open: false, order: [], at: 0, shown: false, got: {} };
  const ids = deck.items.map((s) => s.id);
  const kept = saved.order.filter((id) => ids.includes(id));
  saved.order = [...kept, ...shuffle(ids.filter((id) => !kept.includes(id)))];
  return (cache[deck.key] = saved);
}

const normalize = (text) => text.normalize("NFC").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");

function update(deck, change, draw) {
  Object.assign(cache[deck.key], change);
  writeLocal(deck.key, JSON.stringify(cache[deck.key]));
  draw();
}

function askPin(deck, draw) {
  openForm({
    title: `${deck.name} 열기`,
    saveLabel: "열기",
    fields: [{ key: "pin", label: "암호", type: "password", required: true }],
    async onSave({ pin }) {
      if (pin !== PIN) return "암호가 달라요.";
      update(deck, { open: true }, draw);
    },
  });
}

export function quiz(name, draw) {
  const deck = DECKS[name];
  if (typedFor !== name) { typed = ""; typedFor = name; }
  const state = load(deck);
  if (!state.open) {
    return [h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-big" }, `${deck.icon} ${deck.name}`),
      h("p", { className: "quiz-kind" }, `${deck.items.length}${deck.unit} · 암호를 넣으면 시작해요`),
      h("button", { type: "button", className: "btn wide", onclick: () => askPin(deck, draw) }, "암호 넣고 열기"))];
  }

  const at = Math.min(state.at, state.order.length - 1);
  const song = deck.items.find((s) => s.id === state.order[at]);
  const move = (next) => { typed = ""; stopPlayer(); update(deck, { at: next, shown: false }, draw); };
  const reveal = () => update(deck, { shown: true }, draw);
  const check = (event) => {
    event.preventDefault();
    if (!song.accept.some((a) => normalize(a) === normalize(typed))) { buzz([40, 60, 40]); toast("땡! 다시"); return; }
    buzz([80, 50, 160]);
    reveal();
    confetti(document.body);
  };

  const input = h("input", { type: "text", id: "quiz-answer", placeholder: deck.answer, maxLength: 60, autocomplete: "off", value: typed, oninput: () => { typed = input.value; } });
  const winner = state.got[song.id];
  const score = (id) => Object.values(state.got).filter((v) => v === id).length;
  const give = (id) => {
    const got = { ...state.got };
    if (got[song.id] === id) delete got[song.id];
    else got[song.id] = id;
    update(deck, { got }, draw);
  };
  const ranked = members().filter((m) => score(m.id)).sort((a, b) => score(b.id) - score(a.id));

  return [
    h("p", { className: "tip quiz-how" }, deck.how),
    h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-kind" }, `${at + 1} / ${state.order.length} · ${song.kind}`),
      h("p", { className: "quiz-big" }, state.shown ? song.title : "???"),
      state.shown && h("p", { className: "quiz-kind" }, song.artist ?? song.info),
      h("button", {
        type: "button", className: "btn wide quiz-play",
        onclick: () => { if (playing === `${name}:${song.id}`) stopPlayer(); else play(name, song); draw(); },
      }, playing === `${name}:${song.id}` ? "■ 정지" : deck.play),
      h("a", {
        className: "quiz-out", target: "_blank", rel: "noopener noreferrer",
        href: `https://www.youtube.com/watch?v=${song.video}`,
      }, "안 나오면 유튜브에서 열기"),
      !state.shown && h("form", { className: "quiz-form", onsubmit: check }, input, h("button", { type: "submit", className: "btn" }, "정답!")),
      !state.shown && h("button", { type: "button", className: "btn ghost wide", onclick: reveal }, "정답 보기"),
      state.shown && h("div", { className: "quiz-who" },
        h("p", { className: "quiz-kind" }, "누가 맞혔어?"),
        h("div", { className: "people center" }, members().map((m) =>
          h("button", { type: "button", className: winner === m.id ? "person on" : "person", onclick: () => give(m.id) }, m.name)))),
      h("div", { className: "quiz-nav" },
        h("button", { type: "button", className: "btn ghost", disabled: at === 0, onclick: () => move(at - 1) }, "이전"),
        h("button", { type: "button", className: "btn", disabled: at === state.order.length - 1, onclick: () => move(at + 1) }, deck.next))),
    ranked.length > 0 && h("div", { className: "card" },
      h("p", { className: "title" }, "점수"),
      ranked.map((m) => h("p", { className: "quiz-score" }, h("span", {}, member(m.id).name), h("b", {}, `${score(m.id)}점`)))),
    h("div", { className: "quiz-nav" },
      h("button", {
        type: "button", className: "btn ghost",
        onclick: () => { if (confirm("점수를 지우고 문제를 다시 섞을까요?")) { typed = ""; stopPlayer(); update(deck, { order: shuffle(state.order), at: 0, shown: false, got: {} }, draw); } },
      }, "처음부터"),
      h("button", { type: "button", className: "btn ghost", onclick: () => { stopPlayer(); update(deck, { open: false }, draw); } }, "다시 잠그기")),
  ].filter(Boolean);
}
