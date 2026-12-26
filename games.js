// 여행 중간에 바로 하는 미니게임.
import { h, openStage, copy, segmented } from "./ui.js";
import { peoplePicker } from "./people.js";
import { random, shuffle, color, buzz, wait, confetti } from "./fx.js";
import { ladder } from "./ladder.js";
import { openMission } from "./mission.js";
import { scoreboard } from "./scores.js";

// ---------- 손가락 뽑기 ----------
function fingers() {
  const help = h("p", {}, "");
  const pad = h("div", { className: "finger-pad" }, help);
  const bar = h("div", {});
  const dots = new Map();
  let mode = "one", round = 0, locked = false, shown = false, timer;
  openStage("손가락 뽑기", h("div", {}, bar, pad), () => { clearTimeout(timer); round++; });

  const need = () => (mode === "two" ? 3 : 2);
  const idle = () => { help.textContent = `${need()}명 이상, 손가락을 올리고 기다리세요`; };
  const pickMode = (next) => {
    mode = next;
    bar.replaceChildren(segmented([["one", "1명 뽑기"], ["two", "2명 뽑기"], ["team", "두 팀"]], mode, pickMode));
    idle();
  };

  const arm = () => {
    clearTimeout(timer);
    round++;
    for (const dot of dots.values()) dot.classList.remove("arming");
    idle();
    if (dots.size < need()) return;
    for (const dot of dots.values()) { void dot.offsetWidth; dot.classList.add("arming"); }
    help.textContent = "그대로…";
    timer = setTimeout(reveal, 2200);
  };

  async function reveal() {
    locked = true;
    const mine = round;
    const list = shuffle([...dots.values()]);
    // 빛이 손가락 사이를 옮겨 다니다가 느려지며 멈춘다.
    for (let i = 0; i < 14; i++) {
      list.forEach((d, k) => d.classList.toggle("lit", k === i % list.length));
      buzz(10);
      await wait(70 + i * i * 1.6);
      if (mine !== round) return;
    }
    if (mode === "team") {
      list.forEach((d, k) => { d.style.setProperty("--c", color(k % 2)); d.classList.add("win"); d.dataset.label = k % 2 ? "B팀" : "A팀"; });
      help.textContent = "팀이 정해졌어요. 손을 모두 떼면 다시 해요";
    } else {
      const winners = new Set(list.slice(0, mode === "two" ? 2 : 1));
      for (const d of list) d.classList.add(winners.has(d) ? "win" : "lose");
      help.textContent = "당첨! 손을 모두 떼면 다시 해요";
      confetti();
    }
    for (const d of list) d.classList.remove("lit", "arming");
    buzz([80, 60, 200]);
    shown = true;
    clearWhenEmpty();
  }

  /** 결과를 보여 준 뒤 손을 모두 뗐으면 잠시 후 비운다. */
  function clearWhenEmpty() {
    if (!shown || ![...dots.values()].every((d) => d.dataset.up)) return;
    timer = setTimeout(() => {
      for (const d of dots.values()) d.remove();
      dots.clear();
      locked = shown = false;
      idle();
    }, 1800);
  }

  const place = (dot, e) => {
    const box = pad.getBoundingClientRect();
    dot.style.left = `${e.clientX - box.left}px`;
    dot.style.top = `${e.clientY - box.top}px`;
  };
  const lift = (e) => {
    const dot = dots.get(e.pointerId);
    if (!dot) return;
    if (!locked) { dot.remove(); dots.delete(e.pointerId); arm(); return; }
    dot.dataset.up = "1";
    clearWhenEmpty();
  };
  let next = 0;
  pad.onpointerdown = (e) => {
    if (locked) return;
    const dot = h("i", {}, h("span"));
    dot.style.setProperty("--c", color(next++));
    dots.set(e.pointerId, dot);
    pad.append(dot);
    place(dot, e);
    arm();
  };
  pad.onpointermove = (e) => { const dot = dots.get(e.pointerId); if (dot) place(dot, e); };
  pad.onpointerup = pad.onpointercancel = lift;
  pad.oncontextmenu = (e) => e.preventDefault();
  pickMode("one");
}

// ---------- 제비뽑기 ----------
function lots() {
  const body = h("div", {});
  openStage("제비뽑기", body);
  let count = 1, label = "설거지";
  const setup = () => {
    const out = h("b", {}, `${count}장`);
    const step = (d) => { count = Math.min(5, Math.max(1, count + d)); out.textContent = `${count}장`; };
    const name = h("input", { type: "text", maxLength: 8, value: label, ariaLabel: "당첨 쪽지에 적을 말" });
    body.replaceChildren(
      h("p", { className: "stage-help" }, "휴대폰을 돌려 가며 한 장씩 뒤집어요."),
      h("label", { className: "field" }, "당첨 쪽지에 적을 말", name),
      h("div", { className: "stepper" }, "당첨 쪽지",
        h("button", { type: "button", ariaLabel: "줄이기", onclick: () => step(-1) }, "−"), out,
        h("button", { type: "button", ariaLabel: "늘리기", onclick: () => step(1) }, "+")),
      peoplePicker({ min: 2, max: 10, button: "쪽지 섞기", onDone: (names) => { label = name.value.trim() || "당첨"; run(names); } }));
  };
  function run(names) {
    const total = Math.min(count, names.length - 1);
    const cards = shuffle(names.map((_, i) => i < total));
    const winners = [];
    let turn = 0;
    const who = h("p", { className: "call", role: "status" }, `${names[0]} 차례`);
    const grid = h("div", { className: "lots" });
    const flip = (button, win) => {
      if (button.classList.contains("open") || turn >= names.length || winners.length === total) return;
      const name = names[turn++];
      button.classList.add("open", win ? "hit" : "miss");
      button.replaceChildren(h("b", {}, win ? label : "통과"), h("small", {}, name));
      if (win) { winners.push(name); buzz([100, 50, 200]); confetti(); } else buzz(30);
      if (winners.length === total) {
        who.textContent = `${label}: ${winners.join(", ")}`;
        who.classList.add("landed");
        for (const [i, b] of [...grid.children].entries()) {
          if (!b.classList.contains("open")) { b.classList.add("open", "rest"); b.replaceChildren(h("b", {}, cards[i] ? label : "통과")); }
        }
      } else who.textContent = `${names[turn]} 차례`;
    };
    grid.append(...cards.map((win, i) => h("button", { type: "button", onclick: (e) => flip(e.currentTarget, win) }, h("b", {}, `${i + 1}`))));
    body.replaceChildren(who, grid,
      h("div", { className: "two" },
        h("button", { type: "button", className: "btn", onclick: () => run(names) }, "다시 섞기"),
        h("button", { type: "button", className: "btn ghost", onclick: setup }, "처음부터")));
  }
  setup();
}

// ---------- 폭탄 돌리기 ----------
const TOPICS = ["과일 이름", "바다 생물", "지하철역 이름", "라면 이름", "나라 이름", "노래 제목", "화학 원소", "편의점 간식",
  "영화 제목", "동물 이름", "치킨 메뉴", "건대 근처 가게", "아이돌 그룹", "회사 이름", "반찬 이름", "보드게임 이름",
  "겨울 하면 떠오르는 것", "전공 과목", "탈것", "'아'로 시작하는 말"];
const losses = new Map();

function bombArt() {
  const box = h("div", { className: "bomb-art" });
  box.innerHTML = '<svg viewBox="0 0 200 200" aria-hidden="true"><path class="fuse" d="M122 62c8-26 30-30 46-20"/><g class="spark"><path d="M168 26v12M168 46v12M156 42h-12M192 42h-12M160 34l-8-8M184 58l-8-8M176 34l8-8M152 58l8-8"/></g><rect x="100" y="56" width="34" height="24" rx="5" transform="rotate(28 117 68)" fill="#31435f"/><circle cx="92" cy="122" r="64" fill="#0e1f3d"/><path d="M50 108c4-20 18-33 36-36" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".35"/></svg>';
  return box;
}

function bomb() {
  const body = h("div", { className: "bomb" });
  let timer, ticker, audio, players = [];
  const stop = () => { clearTimeout(timer); clearTimeout(ticker); };
  openStage("폭탄 돌리기", body, () => { stop(); audio?.close(); });
  const beep = (freq, sec, volume = 0.08) => {
    if (!audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + sec);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + sec);
  };
  let deck = shuffle(TOPICS);
  const nextTopic = () => { if (!deck.length) deck = shuffle(TOPICS); return deck.pop(); };
  let topic = nextTopic();
  const score = () => losses.size > 0 && h("ul", { className: "ladder-result" },
    [...losses].sort((a, b) => b[1] - a[1]).map(([name, count]) => h("li", {}, h("b", {}, name), h("span", {}, `${count}번 터짐`))));
  const idle = () => {
    body.classList.remove("boom", "live");
    body.replaceChildren(...[
      h("p", { className: "stage-help" }, "주제에 맞는 말을 하고 휴대폰을 옆 사람에게 넘겨요. 터질 때 들고 있으면 벌칙."),
      h("p", { className: "topic" }, topic),
      bombArt(),
      h("button", { type: "button", className: "btn wide", onclick: start }, "불 붙이기"),
      h("button", { type: "button", className: "btn ghost wide", onclick: () => { topic = nextTopic(); idle(); } }, "주제 바꾸기"),
      score(),
    ].filter(Boolean));
  };
  function start() {
    audio ??= window.AudioContext ? new AudioContext() : null;
    const total = 12000 + random(28000);
    const began = Date.now();
    body.classList.add("live");
    body.replaceChildren(h("p", { className: "topic" }, topic), bombArt(), h("p", { className: "call" }, "말하고 넘기세요!"));
    const tick = () => {
      beep(880, 0.06);
      const left = Math.max(0, 1 - (Date.now() - began) / total);
      ticker = setTimeout(tick, 170 + 700 * left);
    };
    tick();
    timer = setTimeout(boom, total);
  }
  function boom() {
    stop();
    beep(90, 1.2, 0.3);
    beep(140, 0.7, 0.2);
    buzz([400, 100, 400]);
    body.classList.remove("live");
    body.classList.add("boom");
    const again = () => { topic = nextTopic(); idle(); };
    body.replaceChildren(
      h("p", { className: "boom-mark" }, "펑!"),
      h("p", { className: "call" }, "누가 들고 있었나요?"),
      peoplePickerOnce((name) => { losses.set(name, (losses.get(name) ?? 0) + 1); again(); }),
      h("button", { type: "button", className: "btn ghost wide", onclick: again }, "기록 없이 다음 판"));
  }
  const peoplePickerOnce = (onPick) => h("div", { className: "people center" }, players.map((name) =>
    h("button", { type: "button", className: "person", onclick: () => onPick(name) }, name)));

  body.replaceChildren(
    h("p", { className: "stage-help" }, "함께 할 사람을 고르세요. 터진 횟수를 세어 줘요."),
    peoplePicker({ min: 2, max: 10, button: "시작", onDone: (names) => { players = names; idle(); } }));
}

// ---------- 팀·순서 정하기 ----------
function teams() {
  const body = h("div", {});
  openStage("팀·순서 정하기", body);
  let groups = 2;
  const setup = () => {
    const bar = h("div", {});
    const pick = (next) => {
      groups = Number(next);
      bar.replaceChildren(segmented([["1", "순서"], ["2", "2팀"], ["3", "3팀"]], next, pick));
    };
    pick(String(groups));
    body.replaceChildren(bar, peoplePicker({ min: 2, max: 10, button: "섞기", onDone: run }));
  };
  function run(names) {
    const order = shuffle(names);
    const chip = (name, i) => {
      const el = h("li", {}, h("i", {}, groups === 1 ? `${i + 1}` : name.slice(0, 1)), name);
      el.style.setProperty("--c", color(groups === 1 ? i : i % groups));
      el.style.animationDelay = `${i * 180}ms`;
      return el;
    };
    const members = (g) => order.map((name, i) => [name, i]).filter(([, i]) => i % groups === g);
    const out = groups === 1
      ? h("ul", { className: "deal" }, order.map(chip))
      : h("div", { className: "teams" }, Array.from({ length: groups }, (_, g) => {
        const card = h("section", {}, h("h3", {}, `${"ABC"[g]}팀`), h("ul", { className: "deal" }, members(g).map(([name, i]) => chip(name, i))));
        card.style.setProperty("--c", color(g));
        return card;
      }));
    const text = groups === 1
      ? order.map((n, i) => `${i + 1}. ${n}`).join("\n")
      : Array.from({ length: groups }, (_, g) => `${"ABC"[g]}팀: ${members(g).map(([n]) => n).join(", ")}`).join("\n");
    body.replaceChildren(out,
      h("button", { type: "button", className: "btn wide", onclick: () => run(names) }, "다시 섞기"),
      h("div", { className: "two" },
        h("button", { type: "button", className: "btn ghost", onclick: () => copy(text, "결과를 복사했어요") }, "결과 복사"),
        h("button", { type: "button", className: "btn ghost", onclick: setup }, "처음부터")));
  }
  setup();
}

const LIST = [
  ["🕵️", "히든 미션", "여행 끝까지 몰래 수행하기", openMission],
  ["📊", "점수판", "점수 적어 두기", scoreboard],
  ["👆", "손가락 뽑기", "손가락 올리면 당첨", fingers],
  ["🎟️", "제비뽑기", "한 장씩 뒤집기", lots],
  ["🪜", "사다리타기", "말이 타고 내려가요", ladder],
  ["💣", "폭탄 돌리기", "터지기 전에 넘기기", bomb],
  ["🔀", "팀·순서", "팀 나누기, 차례 정하기", teams],
];

export function renderPlay() {
  const view = document.getElementById("view-play");
  if (view.childElementCount) return; // 내용이 바뀌지 않으므로 한 번만 그린다.
  view.append(
    h("div", { className: "head" }, h("h2", {}, "미니게임")),
    h("div", { className: "game-grid" }, LIST.map(([icon, name, desc, open]) =>
      h("button", { type: "button", onclick: () => open() }, h("span", { ariaHidden: "true" }, icon), h("b", {}, name), h("small", {}, desc)))));
}
