// 노래 맞추기. DJ 한 사람이 지니(1분 미리듣기)나 유튜브 재생기로 틀고, 나머지가 맞힌다.
// 암호는 곡 목록을 미리 보지 않게 하는 가림막일 뿐이다(코드는 공개되어 있다).
import { SONGS } from "./songs.js";
import { shuffle, confetti, buzz } from "./fx.js";
import { $, h, members, member, openForm, toast, readLocal, writeLocal, copy } from "./ui.js";

const PIN = "1111";
const KEY = "som-trip-songs-v1";
let saved = null;
let typed = "";

// 재생기는 화면을 다시 그려도 끊기지 않게, 새로 그려지는 영역 바깥(#quiz-player)에 둔다.
let playing = null;

export function stopPlayer() {
  if (!playing) return;
  playing = null;
  $("quiz-player").replaceChildren();
  $("quiz-player").hidden = true;
}

function play(song) {
  const dock = $("quiz-player");
  // 유튜브는 어느 사이트에서 트는지 알아야 재생해 준다. 초대 링크는 빼고 사이트 주소(origin)만 보낸다.
  dock.replaceChildren(h("iframe", {
    referrerPolicy: "strict-origin-when-cross-origin",
    allow: "autoplay; encrypted-media; picture-in-picture",
    allowFullscreen: true,
    title: "노래 재생기",
    src: `https://www.youtube-nocookie.com/embed/${song.video}?autoplay=1&playsinline=1&rel=0`,
  }));
  dock.hidden = false;
  playing = song.id;
  dock.scrollIntoView({ block: "nearest" });
}

/** 유튜브에 다녀오면 화면이 새로 열릴 수 있어 진행 상황을 이 휴대폰에 남긴다. */
function load() {
  if (saved) return saved;
  try { saved = JSON.parse(readLocal(KEY)); } catch { /* 처음부터 */ }
  saved ??= { open: false, order: [], at: 0, shown: false, got: {} };
  const ids = SONGS.map((s) => s.id);
  const kept = saved.order.filter((id) => ids.includes(id));
  saved.order = [...kept, ...shuffle(ids.filter((id) => !kept.includes(id)))];
  return saved;
}

const normalize = (text) => text.normalize("NFC").toLowerCase().replace(/[^0-9a-z가-힣]/g, "");

function update(change, draw) {
  Object.assign(saved, change);
  writeLocal(KEY, JSON.stringify(saved));
  draw();
}

function askPin(draw) {
  openForm({
    title: "노래 맞추기 열기",
    saveLabel: "열기",
    fields: [{ key: "pin", label: "암호", type: "password", required: true }],
    async onSave({ pin }) {
      if (pin !== PIN) return "암호가 달라요.";
      update({ open: true }, draw);
    },
  });
}

export function songQuiz(draw) {
  const state = load();
  if (!state.open) {
    return [h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-big" }, "🎵 노래 맞추기"),
      h("p", { className: "quiz-kind" }, `${SONGS.length}곡 · 암호를 넣으면 시작해요`),
      h("button", { type: "button", className: "btn wide", onclick: () => askPin(draw) }, "암호 넣고 열기"))];
  }

  const at = Math.min(state.at, state.order.length - 1);
  const song = SONGS.find((s) => s.id === state.order[at]);
  const move = (next) => { typed = ""; stopPlayer(); update({ at: next, shown: false }, draw); };
  const reveal = () => update({ shown: true }, draw);
  const query = `${song.title} ${song.artist.replace(/ \(.*\)$/, "").split("·")[0]}`;
  const check = (event) => {
    event.preventDefault();
    if (!song.accept.some((a) => normalize(a) === normalize(typed))) { buzz([40, 60, 40]); toast("땡! 다시"); return; }
    buzz([80, 50, 160]);
    reveal();
    confetti(document.body);
  };

  const input = h("input", { type: "text", id: "quiz-answer", placeholder: "노래 제목", maxLength: 60, autocomplete: "off", value: typed, oninput: () => { typed = input.value; } });
  const winner = state.got[song.id];
  const score = (id) => Object.values(state.got).filter((v) => v === id).length;
  const give = (id) => {
    const got = { ...state.got };
    if (got[song.id] === id) delete got[song.id];
    else got[song.id] = id;
    update({ got }, draw);
  };
  const ranked = members().filter((m) => score(m.id)).sort((a, b) => score(b.id) - score(a.id));

  return [
    h("p", { className: "tip quiz-how" }, "운전하지 않는 사람이 DJ. DJ만 폰을 보고 노래를 틀고, 나머지가 맞혀요."),
    h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-kind" }, `${at + 1} / ${state.order.length} · ${song.kind}`),
      h("p", { className: "quiz-big" }, state.shown ? song.title : "???"),
      state.shown && h("p", { className: "quiz-kind" }, song.artist),
      h("a", {
        className: "btn wide quiz-play", target: "_blank", rel: "noopener noreferrer",
        href: `https://www.genie.co.kr/search/searchMain?query=${encodeURIComponent(query)}`,
        // 누른 링크가 먼저 열린 뒤에 유튜브 재생기를 끈다.
        onclick: () => { if (playing) setTimeout(() => { stopPlayer(); draw(); }); },
      }, "지니에서 듣기 (DJ)"),
      h("button", { type: "button", className: "btn ghost wide", onclick: () => copy(query, "곡 제목을 복사했어요") }, "제목 복사 (음악 앱용)"),
      h("button", {
        type: "button", className: "btn ghost wide quiz-yt",
        onclick: () => { if (playing === song.id) stopPlayer(); else play(song); draw(); },
      }, playing === song.id ? "■ 유튜브 정지" : "▶ 유튜브로 여기서 틀기 (광고 있음)"),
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
        h("button", { type: "button", className: "btn", disabled: at === state.order.length - 1, onclick: () => move(at + 1) }, "다음 곡"))),
    ranked.length > 0 && h("div", { className: "card" },
      h("p", { className: "title" }, "점수"),
      ranked.map((m) => h("p", { className: "quiz-score" }, h("span", {}, member(m.id).name), h("b", {}, `${score(m.id)}점`)))),
    h("div", { className: "quiz-nav" },
      h("button", {
        type: "button", className: "btn ghost",
        onclick: () => { if (confirm("점수를 지우고 곡을 다시 섞을까요?")) { typed = ""; stopPlayer(); update({ order: shuffle(state.order), at: 0, shown: false, got: {} }, draw); } },
      }, "처음부터"),
      h("button", { type: "button", className: "btn ghost", onclick: () => { stopPlayer(); update({ open: false }, draw); } }, "다시 잠그기")),
  ].filter(Boolean);
}
