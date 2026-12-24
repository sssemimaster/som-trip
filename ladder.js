// 사다리타기: 결과를 정하고, 말이 사다리를 타고 내려가는 것을 지켜본다.
import { h, openStage } from "./ui.js";
import { peoplePicker } from "./people.js";
import { random, shuffle, color, buzz, confetti } from "./fx.js";

export const ROWS = 10;
/** rungs[r] 에 c 가 있으면 r 번째 줄에서 c 와 c+1 사이에 가로줄이 있다. */
export function makeRungs(n, rand = () => random(1000) / 1000) {
  const rungs = Array.from({ length: ROWS }, () => {
    const row = new Set();
    for (let c = 0; c < n - 1; c++) if (!row.has(c - 1) && rand() < 0.42) row.add(c);
    return row;
  });
  // 모든 이웃 줄 사이에 가로줄이 적어도 두 개는 있게 한다.
  for (let c = 0; c < n - 1; c++) {
    for (let tries = 0; rungs.filter((row) => row.has(c)).length < 2 && tries < 50; tries++) {
      const row = rungs[Math.floor(rand() * ROWS)];
      if (!row.has(c - 1) && !row.has(c + 1)) row.add(c);
    }
  }
  return rungs;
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

const PRESETS = [
  ["당첨 하나", () => ["당첨"], "통과"],
  ["벌칙 하나", () => ["벌칙"], "통과"],
  ["심부름", () => ["설거지", "상 차리기", "뒷정리", "장 보기"], "면제"],
  ["순서", (n) => Array.from({ length: n }, (_, i) => `${i + 1}번`), ""],
];

const svg = (tag, attrs = {}, ...children) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
};

export function ladder() {
  const body = h("div", { className: "ladder-game" });
  let closed = false;
  openStage("사다리타기", body, () => { closed = true; });

  const setup = () => body.replaceChildren(
    h("p", { className: "stage-help" }, "누가 탈지 고르세요."),
    peoplePicker({ min: 2, max: 8, button: "다음: 결과 정하기", onDone: prizes }));

  function prizes(names) {
    const inputs = names.map((_, i) => h("input", { type: "text", maxLength: 8, ariaLabel: `결과 ${i + 1}` }));
    const fill = ([, items, rest]) => {
      const list = items(names.length).slice(0, names.length);
      inputs.forEach((input, i) => { input.value = list[i] ?? rest; });
    };
    fill(PRESETS[0]);
    body.replaceChildren(
      h("p", { className: "stage-help" }, "바닥에 놓일 결과예요. 자리는 무작위로 섞여요."),
      h("div", { className: "presets" }, PRESETS.map((preset) => h("button", { type: "button", className: "person", onclick: () => fill(preset) }, preset[0]))),
      h("div", { className: "results-input" }, inputs),
      h("button", {
        type: "button", className: "btn wide",
        onclick: () => play(names, shuffle(inputs.map((x, i) => x.value.trim() || `${i + 1}번`))),
      }, "사다리 만들기"));
  }

  function play(names, results) {
    const n = names.length;
    const rungs = makeRungs(n);
    const W = 60, H = 30, TOP = 22;
    const x = (c) => c * W + W / 2;
    const y = (r) => TOP + r * H;
    const height = y(ROWS + 1) + TOP;
    const rails = svg("g", { class: "rails" });
    for (let c = 0; c < n; c++) rails.append(svg("line", { x1: x(c), x2: x(c), y1: y(0), y2: y(ROWS + 1) }));
    rungs.forEach((row, r) => row.forEach((c) => rails.append(svg("line", { x1: x(c), x2: x(c + 1), y1: y(r + 1), y2: y(r + 1) }))));
    const trails = svg("g");
    const cover = svg("g", { class: "cover" },
      svg("rect", { x: 0, y: y(1) - 12, width: n * W, height: y(ROWS) - y(1) + 24, rx: 14 }),
      svg("text", { x: (n * W) / 2, y: height / 2 }, "출발하면 열려요"));
    const tokens = svg("g");
    const art = svg("svg", { viewBox: `0 0 ${n * W} ${height}`, class: "ladder" }, rails, trails, cover, tokens);

    const done = new Set();
    let running = Promise.resolve();
    const bottoms = results.map(() => h("span", { className: "prize" }, "?"));
    const summary = h("ul", { className: "ladder-result" });
    const tops = names.map((name, i) => {
      const button = h("button", { type: "button", onclick: () => go(i) }, name);
      button.style.setProperty("--c", color(i));
      return button;
    });
    const all = h("button", { type: "button", className: "btn wide", onclick: () => names.forEach((_, i) => go(i)) }, "모두 한 번에 보기");

    /** 한 사람씩 차례로 내려간다. */
    function go(i) {
      if (done.has(i)) return;
      done.add(i);
      tops[i].disabled = true;
      running = running.then(() => ride(i));
    }

    function ride(i) {
      if (closed || !art.isConnected) return;
      cover.classList.add("open");
      const { end, path } = trace(rungs, i);
      const d = path.map(([c, r], k) => `${k ? "L" : "M"}${x(c)} ${y(r)}`).join(" ");
      const line = svg("path", { d, class: "trail", stroke: color(i) });
      const token = svg("g", { class: "token" },
        svg("circle", { r: 15, fill: color(i) }),
        svg("text", {}, names[i].slice(0, 1)));
      trails.append(line);
      tokens.append(token);
      const length = line.getTotalLength();
      line.style.strokeDasharray = length;
      line.style.strokeDashoffset = length;
      const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 900 + length * 2.2;
      return new Promise((resolve) => {
        let began;
        const step = (now) => {
          began ??= now;
          const t = Math.min(1, (now - began) / duration);
          const at = length * t;
          const point = line.getPointAtLength(at);
          token.setAttribute("transform", `translate(${point.x} ${point.y})`);
          line.style.strokeDashoffset = length - at;
          if (t < 1 && !closed) { requestAnimationFrame(step); return; }
          bottoms[end].textContent = results[end];
          bottoms[end].classList.add("open");
          bottoms[end].style.setProperty("--c", color(i));
          summary.append(h("li", {}, h("b", {}, names[i]), h("span", {}, results[end])));
          buzz(60);
          if (/당첨|벌칙/.test(results[end])) confetti();
          if (done.size === n && summary.children.length === n) all.hidden = true;
          resolve();
        };
        requestAnimationFrame(step);
      });
    }

    const row = (cls, items) => {
      const el = h("div", { className: cls }, items);
      el.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
      return el;
    };
    body.replaceChildren(
      h("p", { className: "stage-help" }, "이름을 누르면 한 명씩 타고 내려가요."),
      row("ladder-row", tops), art, row("ladder-row bottom", bottoms), all, summary,
      h("div", { className: "two" },
        h("button", { type: "button", className: "btn ghost", onclick: () => play(names, shuffle(results)) }, "다시 섞기"),
        h("button", { type: "button", className: "btn ghost", onclick: setup }, "처음부터")));
  }
  setup();
}
