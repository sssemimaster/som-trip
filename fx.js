// 게임 공통 효과: 난수, 섞기, 색, 색종이, 진동.
import { h } from "./ui.js";

export const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export function shuffle(list, pick = random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = pick(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export const COLORS = ["#e8533a", "#1e88c7", "#f29b1d", "#2fa46b", "#8b5cf6", "#d9488b", "#0f9fa8", "#8a6d3b", "#5468d4", "#c2410c"];
export const color = (i) => COLORS[i % COLORS.length];
export const buzz = (pattern) => navigator.vibrate?.(pattern);
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function confetti(host = document.getElementById("stage")) {
  const box = h("div", { className: "confetti", ariaHidden: "true" });
  for (let i = 0; i < 40; i++) {
    const bit = h("i");
    bit.style.cssText = `left:${random(100)}%;background:${color(i)};animation-delay:${random(400)}ms;--drift:${random(120) - 60}px;--spin:${random(720) - 360}deg`;
    box.append(bit);
  }
  host.append(box);
  setTimeout(() => box.remove(), 2400);
}
