// 레크레이션 화면의 꾸밈: 게임 상자 색과 그림, 만국기, 설명 글 꾸미기.
import { h } from "./ui.js";

const art = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ART = {
  bell: art('<path d="M12 46h40M16 46c0-30 32-30 32 0M32 23v-7M26 14h12M8 24l6 4M56 24l-6 4"/>'),
  dice: art('<rect x="9" y="19" width="34" height="34" rx="8" transform="rotate(-10 26 36)"/><path d="M18 30h.1M27 36h.1M36 42h.1" stroke-width="7"/><path d="M38 13l14 3a5 5 0 0 1 4 6l-3 14"/>'),
  mic: art('<rect x="23" y="8" width="18" height="30" rx="9"/><path d="M15 30c0 22 34 22 34 0M32 47v9M22 56h20"/>'),
  cards: art('<rect x="10" y="17" width="25" height="36" rx="5" transform="rotate(-13 22 35)"/><rect x="29" y="12" width="25" height="36" rx="5" transform="rotate(11 41 30)"/><path d="M42 24v12M36 30h12"/>'),
  balloon: art('<path d="M32 42c-11 0-17-9-17-18a17 17 0 0 1 34 0c0 9-6 18-17 18zM29 47h6l-3-5M32 47c-6 5 6 8 0 13"/>'),
  star: art('<path d="M32 8l7 15 16 2-12 11 3 17-14-8-14 8 3-17L9 25l16-2z"/>'),
  lock: art('<rect x="14" y="29" width="36" height="27" rx="6"/><path d="M22 29v-7a10 10 0 0 1 20 0v7M32 40v6"/>'),
};

// [바탕, 글자, 그림자]
const TONES = [["#d9432b", "#fff", "#9c2b19"], ["#1b76b8", "#fff", "#10517f"], ["#ffb84d", "#0e1f3d", "#c9851b"], ["#1f8457", "#fff", "#125c3b"], ["#7048c4", "#fff", "#4c2d8c"]];
const FIXED = { "seed-halli": ["bell", 2], "seed-marble": ["dice", 0] };
const EXTRA = ["mic", "cards", "balloon", "star"];
const hash = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** 글마다 늘 같은 색과 그림을 쓴다. 암호를 풀기 전의 비공개 글은 내용이 드러나지 않게 자물쇠만 보인다. */
export function dress(el, id, nth = 0, hidden = false) {
  const [name, tone] = hidden ? ["lock", -1] : FIXED[id] ?? [EXTRA[hash(id) % EXTRA.length], [1, 3, 4, 0, 2][Math.max(0, nth) % TONES.length]];
  const [bg, fg, shade] = TONES[tone] ?? ["#0e1f3d", "#fff", "#050c1c"];
  el.style.setProperty("--bg", bg);
  el.style.setProperty("--fg", fg);
  el.style.setProperty("--shade", shade);
  const icon = h("span", { className: "emblem" });
  icon.innerHTML = ART[name]; // 위에 적어 둔 고정 그림만 넣는다.
  el.append(icon);
  return el;
}

export function bunting() {
  const flags = Array.from({ length: 13 }, (_, i) => {
    const flag = h("i");
    flag.style.background = TONES[i % TONES.length][0];
    flag.style.marginTop = `${Math.round(Math.sin((i / 12) * Math.PI) * 14)}px`;
    return flag;
  });
  return h("div", { className: "bunting", ariaHidden: "true" }, flags);
}

/** "■ 제목" 줄은 묶음으로, "1. " 줄은 번호표로 보여 준다. 그 밖의 글은 그대로 둔다. */
export function ruleBlocks(text) {
  const blocks = [];
  let lines = null;
  for (const line of text.split("\n")) {
    const title = line.match(/^■\s*(.+)/)?.[1];
    if (title || !lines) {
      lines = [];
      blocks.push({ title, lines });
      if (title) continue;
    }
    lines.push(line);
  }
  return blocks.map(({ title, lines: rows }) => {
    while (rows.length && !rows.at(-1).trim()) rows.pop();
    return (title || rows.length) && h("section", { className: "rule-card" },
      title && h("h4", {}, title),
      rows.map((row) => {
        const step = row.match(/^(\d{1,2})[.)]\s+(.*)/);
        return step ? h("p", { className: "step" }, h("i", {}, step[1]), h("span", {}, step[2]))
          : row.trim() ? h("p", {}, row) : h("br");
      }));
  }).filter(Boolean);
}
