// 노래·이모지·장면·인물 맞추기. 한 사람이 진행하고(노래는 유튜브 재생기, 장면은 올려 둔 사진) 나머지가 맞힌다.
// 암호는 문제 목록을 미리 보지 않게 하는 가림막일 뿐이다(코드는 공개되어 있다).
import { SONGS } from "./songs.js";
import { EMOJI } from "./emoji.js";
import { addStills } from "./stills.js";
import { FACES } from "./faces.js";
import { confetti, buzz } from "./fx.js";
import { $, h, state, members, member, openForm, toast, readLocal, writeLocal } from "./ui.js";

const PIN = "1111";
const DECKS = {
  song: {
    items: () => SONGS, key: "som-trip-songs-v1", name: "노래 맞추기", icon: "🎵", unit: "곡",
    answer: "노래 제목", play: "▶ 여기서 전곡 틀기 (DJ)", next: "다음 곡",
    how: "운전하지 않는 사람이 DJ. DJ만 폰을 보고 노래를 틀고, 나머지가 맞혀요.",
  },
  emoji: {
    items: () => EMOJI, key: "som-trip-emoji-v1", name: "이모지 맞추기", icon: "🤔", unit: "문제",
    answer: "작품 제목", next: "다음 문제",
    how: "이모지를 보고 드라마·영화 제목을 맞혀요. 화면을 다 같이 봐도 돼요.",
  },
  scene: {
    // 아직 받아 오는 중이면 undefined
    items: () => state.data.stills && [...state.data.stills].sort((a, b) => a.createdAt - b.createdAt)
      .map((p) => ({ id: p.id, kind: "사진", title: p.title.split(",")[0].trim(), accept: p.title.split(",").filter((t) => t.trim()), src: p.src })),
    key: "som-trip-stills-v1", name: "장면 맞추기", icon: "🎬", unit: "장",
    answer: "작품 제목", next: "다음 문제",
    how: "사진을 올린 사람이 진행하고, 나머지가 맞혀요.",
  },
  face: {
    items: () => FACES.map((f) => ({ ...f, title: f.name, accept: [f.name, `${f.name}교수`, `${f.name}교수님`] })),
    key: "som-trip-faces-v1", name: "인물 맞추기", icon: "👀", unit: "명",
    answer: "이름", next: "다음 인물",
    how: "눈·코·입만 보고 누구인지 맞혀요.",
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
function load(deck, items) {
  let saved = cache[deck.key];
  if (!saved) {
    try { saved = JSON.parse(readLocal(deck.key)); } catch { /* 처음부터 */ }
    saved ??= { open: false, order: [], at: 0, shown: false, got: {} };
    cache[deck.key] = saved;
  }
  if (!items) return saved; // 받아 오기 전에는 남겨 둔 순서를 건드리지 않는다.
  const ids = items.map((s) => s.id);
  // 문제는 섞지 않고 목록 순서대로 낸다. 목록 순서가 바뀌었으면 진행 위치를 1번으로 돌린다(점수는 그대로).
  const before = saved.order.filter((id) => ids.includes(id));
  if (before.join() !== ids.filter((id) => before.includes(id)).join()) Object.assign(saved, { at: 0, shown: false });
  saved.order = ids;
  return saved;
}

/** 사진에서 눈·코·눈·입만 잘라 정사각형 한 칸에 맞춘다. */
function pieces(face) {
  const [width, height] = face.size;
  return h("div", { className: "face-cut", role: "img", ariaLabel: "눈 코 입 조각" },
    face.cut.map(([x, y, w, ht]) => {
      const img = h("img", { src: face.src, alt: "", draggable: false, onerror: () => toast("사진을 못 불러왔어요. 인터넷을 확인해 주세요") });
      Object.assign(img.style, { width: `${(width / w) * 100}%`, height: `${(height / ht) * 100}%`, left: `${(-x / w) * 100}%`, top: `${(-y / ht) * 100}%` });
      return h("span", {}, img);
    }));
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
  // 사진은 용량이 커서 장면 맞추기를 처음 열 때 받아 온다.
  if (name === "scene" && !state.data.stills) state.store.watch("stills");
  // 인물 문제는 이 휴대폰에서 뺀 것을 건너뛴다.
  const hidden = name === "face" ? load(deck, null).hidden ?? [] : [];
  const items = deck.items()?.filter((i) => !hidden.includes(i.id));
  const run = load(deck, items);
  if (!run.open) {
    return [h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-big" }, `${deck.icon} ${deck.name}`),
      h("p", { className: "quiz-kind" }, items ? `${items.length}${deck.unit} · 암호를 넣으면 시작해요` : "불러오는 중"),
      h("button", { type: "button", className: "btn wide", onclick: () => askPin(deck, draw) }, "암호 넣고 열기"))];
  }

  const restore = hidden.length > 0 && h("button", {
    type: "button", className: "btn ghost wide",
    onclick: () => { if (confirm(`뺀 ${hidden.length}명을 모두 되살릴까요?`)) update(deck, { hidden: [] }, draw); },
  }, `뺀 인물 ${hidden.length}명 되살리기`);
  const lock = h("button", { type: "button", className: "btn ghost", onclick: () => { stopPlayer(); update(deck, { open: false }, draw); } }, "다시 잠그기");
  if (!items?.length) {
    return [h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-big" }, `${deck.icon} ${deck.name}`),
      h("p", { className: "quiz-kind" }, name === "face" ? "인물을 모두 뺐어요." : items ? "장면 사진을 올리면 문제가 돼요." : "불러오는 중"),
      name === "scene" && items && h("button", { type: "button", className: "btn wide", onclick: addStills }, "+ 사진 올리기"),
      restore),
      h("div", { className: "quiz-nav" }, lock)];
  }
  const at = Math.max(0, Math.min(run.at, run.order.length - 1));
  const song = items.find((s) => s.id === run.order[at]);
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
  const winner = run.got[song.id];
  const score = (id) => Object.values(run.got).filter((v) => v === id).length;
  const give = (id) => {
    const got = { ...run.got };
    if (got[song.id] === id) delete got[song.id];
    else got[song.id] = id;
    update(deck, { got }, draw);
  };
  const ranked = members().filter((m) => score(m.id)).sort((a, b) => score(b.id) - score(a.id));

  return [
    h("p", { className: "tip quiz-how" }, deck.how),
    h("div", { className: "card quiz-card" },
      h("p", { className: "quiz-kind" }, `${at + 1} / ${run.order.length}${name === "scene" || name === "face" ? "" : ` · ${song.kind}`}`),
      // 데이터 주소의 사진만 보여 준다(외부 주소는 무시).
      name === "scene" && h("img", { className: "full quiz-still", alt: "문제 사진", src: String(song.src).startsWith("data:image/") ? song.src : "" }),
      name === "face" && (run.shown ? h("img", { className: "face-original", alt: `${song.title} 원본 사진`, src: song.src }) : pieces(song)),
      name === "emoji" && h("p", { className: "quiz-emoji" }, song.emoji),
      h("p", { className: "quiz-big" }, run.shown ? song.title : "???"),
      run.shown && (song.artist ?? song.info) && h("p", { className: "quiz-kind" }, song.artist ?? song.info),
      name === "song" && h("button", {
        type: "button", className: "btn wide quiz-play",
        onclick: () => { if (playing === `${name}:${song.id}`) stopPlayer(); else play(name, song); draw(); },
      }, playing === `${name}:${song.id}` ? "■ 정지" : deck.play),
      name === "song" && h("a", {
        className: "quiz-out", target: "_blank", rel: "noopener noreferrer",
        href: `https://www.youtube.com/watch?v=${song.video}`,
      }, "안 나오면 유튜브에서 열기"),
      !run.shown && h("form", { className: "quiz-form", onsubmit: check }, input, h("button", { type: "submit", className: "btn" }, "정답!")),
      !run.shown && h("button", { type: "button", className: "btn ghost wide", onclick: reveal }, "정답 보기"),
      run.shown && h("div", { className: "quiz-who" },
        h("p", { className: "quiz-kind" }, "누가 맞혔어?"),
        h("div", { className: "people center" }, members().map((m) =>
          h("button", { type: "button", className: winner === m.id ? "person on" : "person", onclick: () => give(m.id) }, m.name)))),
      h("div", { className: "quiz-nav" },
        h("button", { type: "button", className: "btn ghost", disabled: at === 0, onclick: () => move(at - 1) }, "이전"),
        h("button", { type: "button", className: "btn", disabled: at === run.order.length - 1, onclick: () => move(at + 1) }, deck.next))),
    ranked.length > 0 && h("div", { className: "card" },
      h("p", { className: "title" }, "점수"),
      ranked.map((m) => h("p", { className: "quiz-score" }, h("span", {}, member(m.id).name), h("b", {}, `${score(m.id)}점`)))),
    h("div", { className: "quiz-nav" },
      h("button", {
        type: "button", className: "btn ghost",
        onclick: () => { if (confirm("점수를 지우고 1번 문제부터 다시 할까요?")) { typed = ""; stopPlayer(); update(deck, { at: 0, shown: false, got: {} }, draw); } },
      }, "처음부터"),
      lock),
    name === "face" && h("button", {
      type: "button", className: "btn ghost wide",
      onclick: () => { if (confirm("이 인물을 문제에서 뺄까요?")) { typed = ""; update(deck, { hidden: [...hidden, song.id], shown: false }, draw); } },
    }, "이 인물 빼기"),
    restore,
    name === "scene" && h("div", { className: "quiz-nav" },
      h("button", {
        type: "button", className: "btn ghost",
        onclick: async () => { if (confirm("지금 사진을 지울까요?")) { typed = ""; update(deck, { shown: false }, draw); await state.store.remove("stills", song.id); } },
      }, "이 사진 지우기"),
      h("button", { type: "button", className: "btn", onclick: addStills }, "+ 사진 올리기")),
  ].filter(Boolean);
}
