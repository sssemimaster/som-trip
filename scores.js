// 점수판. 여행방에 저장해 모두가 같은 점수를 본다.
import { newId } from "./store.js";
import { h, state, openStage, members } from "./ui.js";
import { color, buzz } from "./fx.js";

const rows = () => [...state.data.scores].sort((a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id)));
const save = (row) => state.store.put("scores", row);

export function scoreboard() {
  const list = h("div", {});
  const input = h("input", { type: "text", maxLength: 12, placeholder: "팀이나 사람 이름", ariaLabel: "이름" });

  /** 같은 이름은 한 번만 넣는다. */
  const add = (names) => {
    const have = new Set(rows().map((r) => r.name));
    let order = Date.now();
    for (const name of names) if (!have.has(name)) save({ id: newId(), name, score: 0, order: order++ });
  };
  const change = (id, step) => {
    const row = state.data.scores.find((r) => r.id === id);
    if (!row) return;
    buzz(15);
    save({ ...row, score: row.score + step });
  };
  const line = (row, i, top) => {
    const el = h("div", { className: "score-row" },
      h("button", { type: "button", className: "edit", ariaLabel: `${row.name} 지우기`, onclick: () => { if (confirm(`${row.name}을(를) 점수판에서 지울까요?`)) state.store.remove("scores", row.id); } }, "✕"),
      h("b", { className: "score-name" }, top > 0 && row.score === top ? `👑 ${row.name}` : row.name),
      h("button", { type: "button", className: "score-step", ariaLabel: `${row.name} 1점 빼기`, onclick: () => change(row.id, -1) }, "−"),
      h("b", { className: "score-num" }, `${row.score}`),
      h("button", { type: "button", className: "score-step plus", ariaLabel: `${row.name} 1점 더하기`, onclick: () => change(row.id, 1) }, "+"));
    el.style.setProperty("--c", color(i));
    return el;
  };
  const draw = () => {
    const all = rows();
    const top = Math.max(0, ...all.map((r) => r.score));
    list.replaceChildren(...(all.length ? all.map((r, i) => line(r, i, top)) : [h("p", { className: "empty" }, "이름을 넣으면 점수를 셀 수 있어요.")]));
  };

  const form = h("form", {
    className: "quiz-form",
    onsubmit: (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      add([name]);
      input.value = "";
    },
  }, input, h("button", { type: "submit", className: "btn" }, "추가"));

  const stage = openStage("점수판", h("div", {}, list, form,
    h("div", { className: "two" },
      h("button", { type: "button", className: "btn ghost", onclick: () => add(members().map((m) => m.name)) }, "팀원 전체 넣기"),
      h("button", { type: "button", className: "btn ghost", onclick: () => add(["A팀", "B팀"]) }, "A·B팀 넣기")),
    h("div", { className: "two" },
      h("button", { type: "button", className: "btn ghost", onclick: () => { if (confirm("모두 0점으로 할까요?")) rows().forEach((r) => save({ ...r, score: 0 })); } }, "점수 0으로"),
      h("button", { type: "button", className: "btn danger", onclick: () => { if (confirm("점수판을 모두 비울까요?")) rows().forEach((r) => state.store.remove("scores", r.id)); } }, "모두 지우기"))));
  stage.refresh = draw;
  draw();
}
