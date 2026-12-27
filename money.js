// 지출 내역과 정산.
import { newId } from "./store.js";
import { balances, transfers } from "./settle.js";
import { $, h, state, members, member, nameOf, openForm, head, editButton, copy, toast, won, when } from "./ui.js";

const KINDS = ["🐟 먹거리", "🚗 교통", "🏡 숙소", "🎲 놀거리", "📦 기타"];

function expenseForm(expense) {
  if (!state.data.members.length) { toast("먼저 홈에서 팀원을 추가해 주세요"); return; }
  const people = members().map((m) => [m.id, m.name]);
  openForm({
    title: expense ? "지출 수정" : "지출 추가",
    fields: [
      { key: "title", label: "어디에 썼나요", value: expense?.title, required: true },
      { key: "amount", label: "금액 (원)", type: "number", value: expense?.amount, required: true },
      { key: "kind", label: "분류", type: "select", options: KINDS.map((k) => [k, k]), value: expense?.kind ?? KINDS[0] },
      { key: "payer", label: "결제한 사람", type: "select", options: people, value: expense?.payer ?? (member(state.me) ? state.me : people[0][0]) },
      { key: "participants", label: "나눠 낼 사람", type: "checks", options: people, value: expense?.participants ?? people.map(([id]) => id) },
    ],
    async onSave(v) {
      const amount = Number(v.amount);
      if (!v.title) return "항목을 입력해 주세요.";
      if (!Number.isInteger(amount) || amount <= 0) return "금액은 1원 이상의 정수로 적어 주세요.";
      if (!v.participants.length) return "나눠 낼 사람을 골라 주세요.";
      await state.store.put("expenses", { id: expense?.id ?? newId(), order: expense?.order ?? Date.now(), ...v, amount });
    },
    onDelete: expense && (() => state.store.remove("expenses", expense.id)),
  });
}

export function renderMoney() {
  const list = [...state.data.expenses].sort((a, b) => b.order - a.order);
  const total = list.reduce((sum, e) => sum + e.amount, 0);
  const moves = transfers(list);
  const all = balances(list);
  const mine = all[state.me];
  // 사람별로 낸 돈, 내 몫(낸 돈 - 차액), 정산할 금액
  const ledger = members().map((m) => {
    const paid = list.filter((e) => e.payer === m.id).reduce((sum, e) => sum + e.amount, 0);
    const diff = all[m.id] ?? 0;
    return { name: m.name, paid, share: paid - diff, diff };
  }).filter((r) => r.paid || r.share);
  const text = moves.map((t) => `${nameOf(t.from)} → ${nameOf(t.to)} ${won(t.amount)}`).join("\n");

  $("view-money").replaceChildren(
    head("지출", "+ 지출", () => expenseForm()),
    h("div", { className: "card" },
      h("p", { className: "memo" }, "총 지출"),
      h("p", { className: "total" }, won(total)),
      mine ? h("p", { className: "memo" }, `${nameOf(state.me)} 님은 ${won(Math.abs(mine))}을 ${mine > 0 ? "받으면" : "보내면"} 돼요.`) : null),
    ledger.length ? h("div", { className: "card" },
      h("p", { className: "title" }, "사람별 정산"),
      h("table", { className: "ledger" },
        h("thead", {}, h("tr", {}, ["이름", "낸 돈", "내 몫", "정산"].map((t) => h("th", {}, t)))),
        h("tbody", {}, ledger.map((r) => h("tr", {},
          h("td", {}, r.name),
          h("td", {}, won(r.paid)),
          h("td", {}, won(r.share)),
          h("td", { className: r.diff > 0 ? "plus" : r.diff < 0 ? "minus" : "" },
            r.diff ? `${r.diff > 0 ? "받기" : "보내기"} ${won(Math.abs(r.diff))}` : "없음"))))),
      h("p", { className: "memo" }, "여러 명이 냈으면 서로 낸 만큼 빼고, 아래 금액만 보내면 끝나요.")) : null,
    moves.length ? h("div", { className: "card" },
      h("p", { className: "title" }, "보낼 돈"),
      moves.map((t) => h("div", { className: "transfer" },
        h("span", {}, `${nameOf(t.from)} → ${nameOf(t.to)}`),
        h("span", { className: "amount" }, won(t.amount)))),
      h("button", { type: "button", className: "btn ghost wide", onclick: () => copy(`[여행 정산]\n${text}`, "정산 결과를 복사했어요") }, "결과 복사")) : null,
    h("h3", {}, "지출 내역"),
    ...list.map((e) => h("article", { className: "card" },
      h("div", { className: "row" },
        h("div", { className: "grow" },
          h("p", { className: "title" }, e.title),
          h("p", { className: "memo" }, `${e.kind ?? "📦 기타"} · ${when(e.order)}\n${nameOf(e.payer)} 결제 · ${e.participants.map(nameOf).join(", ")}`)),
        h("span", { className: "amount" }, won(e.amount)),
        editButton(() => expenseForm(e))))),
    ...(list.length ? [] : [h("p", { className: "empty" }, "마트, 방어회, 기름값부터 적어 보세요.")]));
}
