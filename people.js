// 게임에 참여할 사람 고르기. 팀원이 없으면 번호로 채운다.
import { h, members, toast } from "./ui.js";

export function peoplePicker({ min, max, button, onDone }) {
  let names = members().map((m) => m.name);
  for (let i = 1; names.length < min; i++) names.push(`${i}번`);
  const chosen = new Set(names.slice(0, max));
  const box = h("div", { className: "picker" });
  const draw = () => box.replaceChildren(
    h("p", { className: "picker-count" }, `참여 ${chosen.size}명`),
    h("div", { className: "people" }, names.map((name) => h("button", {
      type: "button", className: chosen.has(name) ? "person on" : "person", ariaPressed: String(chosen.has(name)),
      onclick: () => {
        if (chosen.has(name)) chosen.delete(name);
        else if (chosen.size < max) chosen.add(name);
        else toast(`최대 ${max}명까지예요`);
        draw();
      },
    }, name)),
    h("button", {
      type: "button", className: "person add",
      onclick: () => {
        const name = prompt("이름")?.trim().slice(0, 8);
        if (!name || names.includes(name)) return;
        names = [...names, name];
        if (chosen.size < max) chosen.add(name);
        draw();
      },
    }, "+ 직접 추가")),
    h("button", {
      type: "button", className: "btn wide",
      onclick: () => (chosen.size < min ? toast(`${min}명 이상 골라 주세요`) : onDone(names.filter((n) => chosen.has(n)))),
    }, button));
  draw();
  return box;
}
