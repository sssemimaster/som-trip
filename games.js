// 여행 중간에 바로 하는 미니게임.
import { h, openStage, toast } from "./ui.js";
import { peoplePicker } from "./people.js";

const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = random(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// ---------- 손가락 뽑기 ----------
function fingers() {
  const pad = h("div", { className: "finger-pad" }, h("p", {}, "모두 손가락 하나씩 올리고 기다리세요"));
  const dots = new Map();
  let timer, done = false;
  openStage("손가락 뽑기", pad, () => clearTimeout(timer));

  const arm = () => {
    clearTimeout(timer);
    if (dots.size < 2) return;
    timer = setTimeout(() => {
      done = true;
      const ids = [...dots.keys()];
      const pick = ids[random(ids.length)];
      for (const [id, dot] of dots) dot.classList.add(id === pick ? "win" : "lose");
      pad.querySelector("p").textContent = "당첨! 손을 모두 떼면 다시 시작해요";
      navigator.vibrate?.(300);
    }, 2500);
  };
  const place = (dot, e) => {
    const box = pad.getBoundingClientRect();
    dot.style.left = `${e.clientX - box.left}px`;
    dot.style.top = `${e.clientY - box.top}px`;
  };
  const lift = (e) => {
    const dot = dots.get(e.pointerId);
    if (!dot) return;
    if (!done) { dot.remove(); dots.delete(e.pointerId); arm(); return; }
    dot.dataset.up = "1";
    if ([...dots.values()].every((d) => d.dataset.up)) {
      for (const d of dots.values()) d.remove();
      dots.clear();
      done = false;
      pad.querySelector("p").textContent = "모두 손가락 하나씩 올리고 기다리세요";
    }
  };
  pad.onpointerdown = (e) => {
    if (done) return;
    const dot = h("i");
    dot.style.setProperty("--hue", (dots.size * 67 + 10) % 360);
    dots.set(e.pointerId, dot);
    pad.append(dot);
    place(dot, e);
    arm();
  };
  pad.onpointermove = (e) => { const dot = dots.get(e.pointerId); if (dot) place(dot, e); };
  pad.onpointerup = pad.onpointercancel = lift;
  pad.oncontextmenu = (e) => e.preventDefault();
}

// ---------- 제비뽑기 ----------
function draw() {
  const body = h("div", {});
  let timer;
  openStage("제비뽑기", body, () => clearTimeout(timer));
  let count = 1;
  const setup = () => {
    const label = h("b", {}, `${count}명`);
    const step = (d) => { count = Math.min(5, Math.max(1, count + d)); label.textContent = `${count}명`; };
    body.replaceChildren(
      h("p", { className: "stage-help" }, "누가 설거지할지, 누가 편의점에 갈지 정할 때."),
      h("div", { className: "stepper" }, "뽑을 인원",
        h("button", { type: "button", ariaLabel: "줄이기", onclick: () => step(-1) }, "−"), label,
        h("button", { type: "button", ariaLabel: "늘리기", onclick: () => step(1) }, "+")),
      peoplePicker({ min: 2, max: 10, button: "뽑기", onDone: run }));
  };
  function run(names) {
    const winners = shuffle(names).slice(0, Math.min(count, names.length));
    const slot = h("p", { className: "reveal" }, "");
    body.replaceChildren(slot);
    let i = 0;
    const spin = () => {
      if (i < 18) {
        slot.textContent = names[i % names.length];
        timer = setTimeout(spin, 50 + i * i);
        i++;
        return;
      }
      slot.textContent = winners.join(", ");
      slot.classList.add("landed");
      navigator.vibrate?.(200);
      body.append(h("button", { type: "button", className: "btn wide", onclick: setup }, "다시 뽑기"));
    };
    spin();
  }
  setup();
}

// ---------- 사다리타기 ----------
export const ROWS = 9;
/** rungs[r] 에 c 가 있으면 r 번째 줄에서 c 와 c+1 사이에 가로줄이 있다. */
export function makeRungs(n, rand = Math.random) {
  return Array.from({ length: ROWS }, (_, r) => {
    const row = new Set();
    for (let c = 0; c < n - 1; c++) if (!row.has(c - 1) && rand() < 0.45) row.add(c);
    if (!row.size) row.add(r % (n - 1));
    return row;
  });
}
export function trace(rungs, start) {
  let c = start;
  const path = [[c, 0]];
  rungs.forEach((row, r) => {
    const y = r + 1;
    path.push([c, y]);
    if (row.has(c)) c += 1; else if (row.has(c - 1)) c -= 1;
    path.push([c, y]);
  });
  path.push([c, rungs.length + 1]);
  return { end: c, path };
}

function ladder() {
  const body = h("div", {});
  openStage("사다리타기", body);
  const setup = () => body.replaceChildren(
    h("p", { className: "stage-help" }, "참여자를 고른 뒤 결과를 적어요. 방 배정, 심부름 당번에 좋아요."),
    peoplePicker({ min: 2, max: 6, button: "결과 적기", onDone: results }));
  function results(names) {
    const inputs = names.map((_, i) => h("input", { type: "text", value: i ? "통과" : "당첨", maxLength: 6, ariaLabel: `결과 ${i + 1}` }));
    body.replaceChildren(
      h("div", { className: "results-input" }, inputs),
      h("button", { type: "button", className: "btn wide", onclick: () => run(names, shuffle(inputs.map((x) => x.value.trim() || "통과"))) }, "사다리 만들기"));
  }
  function run(names, prizes) {
    const n = names.length;
    const rungs = makeRungs(n);
    const W = 60, H = 26;
    const x = (c) => c * W + W / 2;
    const y = (r) => r * H + 4;
    const svg = (tag, attrs) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      return el;
    };
    const art = svg("svg", { viewBox: `0 0 ${n * W} ${y(ROWS + 1) + 4}`, class: "ladder" });
    for (let c = 0; c < n; c++) art.append(svg("line", { x1: x(c), x2: x(c), y1: y(0), y2: y(ROWS + 1) }));
    rungs.forEach((row, r) => row.forEach((c) => art.append(svg("line", { x1: x(c), x2: x(c + 1), y1: y(r + 1), y2: y(r + 1) }))));
    const bottoms = prizes.map(() => h("span", {}, "?"));
    const summary = h("p", { className: "call", role: "status" }, "이름을 눌러 보세요");
    const reveal = (i) => {
      const { end, path } = trace(rungs, i);
      const line = svg("polyline", { points: path.map(([c, r]) => `${x(c)},${y(r)}`).join(" "), class: "trail", pathLength: 1 });
      line.style.stroke = `hsl(${i * 67 + 8} 85% 55%)`;
      art.append(line);
      setTimeout(() => { bottoms[end].textContent = prizes[end]; summary.textContent = `${names[i]}: ${prizes[end]}`; }, 900);
    };
    const tops = names.map((name, i) => h("button", { type: "button", onclick: (e) => { e.target.disabled = true; reveal(i); } }, name));
    const row = (cls, items) => { const el = h("div", { className: cls }, items); el.style.gridTemplateColumns = `repeat(${n}, 1fr)`; return el; };
    body.replaceChildren(row("ladder-row", tops), art, row("ladder-row bottom", bottoms), summary,
      h("button", { type: "button", className: "btn ghost wide", onclick: setup }, "새 사다리"));
  }
  setup();
}

// ---------- 폭탄 돌리기 ----------
const TOPICS = ["과일 이름", "바다 생물", "지하철역 이름", "라면 이름", "나라 이름", "노래 제목", "화학 원소", "편의점 간식"];
function bomb() {
  const body = h("div", { className: "bomb" });
  let timer, ticker, audio;
  const stop = () => { clearTimeout(timer); clearTimeout(ticker); };
  openStage("폭탄 돌리기", body, () => { stop(); audio?.close(); });
  const beep = (freq, sec) => {
    if (!audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + sec);
  };
  let topic = TOPICS[random(TOPICS.length)];
  const idle = () => body.replaceChildren(
    h("p", { className: "stage-help" }, "주제에 맞는 말을 하고 휴대폰을 옆 사람에게 넘겨요. 터질 때 들고 있으면 벌칙."),
    h("p", { className: "reveal" }, topic),
    h("button", { type: "button", className: "btn ghost wide", onclick: () => { topic = TOPICS[(TOPICS.indexOf(topic) + 1) % TOPICS.length]; idle(); } }, "주제 바꾸기"),
    h("button", { type: "button", className: "btn wide", onclick: start }, "불 붙이기"));
  function start() {
    audio ??= window.AudioContext ? new AudioContext() : null;
    const total = 12000 + random(23000);
    const began = Date.now();
    const icon = h("p", { className: "bomb-icon lit" }, "💣");
    body.replaceChildren(h("p", { className: "reveal" }, topic), icon);
    const tick = () => {
      beep(880, 0.05);
      const left = Math.max(0, 1 - (Date.now() - began) / total);
      ticker = setTimeout(tick, 180 + 700 * left);
    };
    tick();
    timer = setTimeout(() => {
      stop();
      beep(110, 0.9);
      navigator.vibrate?.([400, 100, 400]);
      body.classList.add("boom");
      icon.textContent = "💥";
      body.append(h("button", { type: "button", className: "btn wide", onclick: () => { body.classList.remove("boom"); idle(); } }, "다시 하기"));
    }, total);
  }
  idle();
}

// ---------- 팀·순서 정하기 ----------
function teams() {
  const body = h("div", {});
  openStage("팀·순서 정하기", body);
  let groups = 1;
  const setup = () => {
    const seg = h("div", { className: "segmented" }, [[1, "순서"], [2, "2팀"], [3, "3팀"]].map(([n, label]) =>
      h("button", { type: "button", ariaPressed: String(groups === n), onclick: () => { groups = n; [...seg.children].forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === label))); } }, label)));
    body.replaceChildren(seg, peoplePicker({ min: 2, max: 10, button: "섞기", onDone: run }));
  };
  function run(names) {
    const order = shuffle(names);
    const out = groups === 1
      ? h("ol", { className: "order" }, order.map((n) => h("li", {}, n)))
      : h("div", { className: "teams" }, Array.from({ length: groups }, (_, g) =>
        h("div", { className: "card" }, h("p", { className: "title" }, `${g + 1}팀`), order.filter((_, i) => i % groups === g).map((n) => h("p", {}, n)))));
    body.replaceChildren(out, h("button", { type: "button", className: "btn wide", onclick: () => run(names) }, "다시 섞기"));
  }
  setup();
}

const LIST = [
  ["👆", "손가락 뽑기", "손가락을 올리면 한 명 당첨", fingers],
  ["🎟️", "제비뽑기", "당번·심부름 정하기", draw],
  ["🪜", "사다리타기", "결과를 적고 타 보기", ladder],
  ["💣", "폭탄 돌리기", "터지기 전에 넘기기", bomb],
  ["🔀", "팀·순서", "팀 나누기와 차례 정하기", teams],
];

export function renderPlay() {
  const view = document.getElementById("view-play");
  if (view.childElementCount) return; // 내용이 바뀌지 않으므로 한 번만 그린다.
  view.append(
    h("div", { className: "head" }, h("h2", {}, "미니게임")),
    h("div", { className: "game-grid" }, LIST.map(([icon, name, desc, open]) =>
      h("button", { type: "button", onclick: open }, h("span", { ariaHidden: "true" }, icon), h("b", {}, name), h("small", {}, desc)))));
}
