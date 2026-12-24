import { createStore, newId, shared, tripIdFromUrl, COLLECTIONS } from "./store.js";
import { TRIP_DATE } from "./seed.js";
import { balances, transfers } from "./settle.js";

const data = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
let store;
let me = readLocal("som-trip-me");

const $ = (id) => document.getElementById(id);
const won = (n) => `${n.toLocaleString("ko-KR")}원`;

/** 사용자 입력은 항상 텍스트 노드로만 넣는다(HTML 해석 없음). */
function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

function readLocal(key) { try { return localStorage.getItem(key); } catch { return null; } }
function writeLocal(key, value) { try { localStorage.setItem(key, value); } catch { /* 무시 */ } }

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("toast").classList.remove("show"), 1800);
}

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { prompt("아래 내용을 복사하세요", text); }
}

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id));
const members = () => [...data.members].sort(byOrder);
const nameOf = (id) => data.members.find((m) => m.id === id)?.name ?? "(삭제된 사람)";

// ---------- 입력창 ----------

/**
 * fields: { key, label, type, value, options, required }
 * onSave 가 문자열을 돌려주면 오류로 보여 주고 창을 닫지 않는다.
 */
function openForm({ title, fields, onSave, onDelete }) {
  const dialog = $("dialog");
  const inputs = {};
  const error = h("p", { className: "error", hidden: true });

  const rows = fields.map((f) => {
    if (f.type === "checks") {
      const boxes = f.options.map(([value, label]) =>
        h("input", { type: "checkbox", value, checked: f.value.includes(value) }));
      inputs[f.key] = () => boxes.filter((b) => b.checked).map((b) => b.value);
      return h("fieldset", {}, h("legend", {}, f.label),
        h("div", { className: "checks" }, boxes.map((b, i) => h("label", {}, b, ` ${f.options[i][1]}`))));
    }
    let input;
    if (f.type === "select") {
      input = h("select", {}, f.options.map(([value, label]) => h("option", { value }, label)));
    } else if (f.type === "textarea") {
      input = h("textarea", { rows: f.rows || 3, maxLength: 500 });
    } else {
      input = h("input", { type: f.type || "text" });
      if (input.type === "text") input.maxLength = f.maxLength || 80;
      if (input.type === "number") Object.assign(input, { min: 1, max: 100000000, step: 1, inputMode: "numeric" });
    }
    input.value = f.value ?? "";
    input.required = Boolean(f.required);
    input.name = f.key;
    inputs[f.key] = () => input.value.trim();
    return h("label", { className: "field" }, f.label, input);
  });

  const form = h("form", {},
    h("h2", {}, title), rows, error,
    h("div", { className: "actions" },
      onDelete && h("button", {
        type: "button", className: "btn danger",
        onclick: async () => { if (confirm("삭제할까요?")) { await onDelete(); dialog.close(); } },
      }, "삭제"),
      h("button", { type: "button", className: "btn ghost", onclick: () => dialog.close() }, "취소"),
      h("button", { type: "submit", className: "btn" }, "저장")));

  form.onsubmit = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(Object.entries(inputs).map(([k, get]) => [k, get()]));
    const message = await onSave(values);
    if (message) { error.textContent = message; error.hidden = false; } else dialog.close();
  };

  dialog.replaceChildren(form);
  dialog.showModal();
}

const head = (title, label, onclick) =>
  h("div", { className: "head" }, h("h2", {}, title),
    h("button", { type: "button", className: "btn", onclick }, label));
const editButton = (onclick) => h("button", { type: "button", className: "edit", onclick }, "수정");

// ---------- 일정 ----------

function planForm(plan) {
  openForm({
    title: plan ? "일정 수정" : "일정 추가",
    fields: [
      { key: "day", label: "날짜", type: "date", value: plan?.day ?? TRIP_DATE, required: true },
      { key: "time", label: "시간 (비워도 됨)", type: "time", value: plan?.time },
      { key: "title", label: "할 일", value: plan?.title, required: true },
      { key: "memo", label: "메모", type: "textarea", value: plan?.memo },
    ],
    async onSave(v) {
      if (!v.title) return "할 일을 입력해 주세요.";
      const [hh, mm] = v.time.split(":").map(Number);
      // 시간이 바뀌지 않았으면 기존 순서를 지키고, 시간이 없으면 그날 맨 뒤에 둔다.
      const order = plan && plan.time === v.time && plan.day === v.day ? plan.order
        : v.time ? hh * 60 + mm
        : 2000 + data.plans.filter((p) => p.day === v.day).length;
      await store.put("plans", { id: plan?.id ?? newId(), ...v, order });
    },
    onDelete: plan && (() => store.remove("plans", plan.id)),
  });
}

function renderPlans() {
  const days = [...new Set(data.plans.map((p) => p.day))].sort();
  const label = (day) => new Date(`${day}T00:00:00+09:00`)
    .toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
  $("view-plan").replaceChildren(
    head("여행 일정", "+ 일정", () => planForm()),
    ...days.map((day) => h("div", { className: "timeline" }, h("h3", {}, label(day)),
      data.plans.filter((p) => p.day === day).sort(byOrder).map((p) =>
        h("article", { className: "card" },
          h("span", { className: "time" }, p.time || "이어서"),
          h("div", { className: "grow" },
            h("p", { className: "title" }, p.title),
            p.memo && h("p", { className: "memo" }, p.memo)),
          editButton(() => planForm(p)))))),
    ...(days.length ? [] : [h("p", { className: "empty" }, "아직 일정이 없어요.")]));
}

// ---------- 장소 ----------

const CATEGORIES = ["모임", "장보기", "숙소", "맛집", "놀거리", "기타"];

function placeForm(place) {
  openForm({
    title: place ? "장소 수정" : "장소 추가",
    fields: [
      { key: "category", label: "종류", type: "select", value: place?.category ?? "맛집", options: CATEGORIES.map((c) => [c, c]) },
      { key: "name", label: "이름", value: place?.name, required: true },
      { key: "address", label: "주소", value: place?.address, maxLength: 120 },
      { key: "phone", label: "전화번호 (가게·숙소만)", type: "tel", value: place?.phone },
      { key: "link", label: "참고 링크 (https://…)", type: "url", value: place?.link },
      { key: "memo", label: "메모", type: "textarea", value: place?.memo },
    ],
    async onSave(v) {
      if (!v.name) return "이름을 입력해 주세요.";
      if (v.link && !/^https?:\/\//i.test(v.link)) return "링크는 http:// 또는 https:// 로 시작해야 해요.";
      await store.put("places", { id: place?.id ?? newId(), order: place?.order ?? Date.now(), ...v });
    },
    onDelete: place && (() => store.remove("places", place.id)),
  });
}

function renderPlaces() {
  const out = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);
  $("view-place").replaceChildren(
    head("장소 모음", "+ 장소", () => placeForm()),
    ...[...data.places].sort(byOrder).map((p) => {
      const query = encodeURIComponent(p.address || p.name);
      return h("article", { className: "card" },
        h("div", { className: "row" },
          h("div", { className: "grow" },
            h("span", { className: "tag" }, p.category),
            h("p", { className: "title" }, p.name),
            p.address && h("p", { className: "memo" }, p.address),
            p.memo && h("p", { className: "memo" }, p.memo)),
          editButton(() => placeForm(p))),
        h("div", { className: "links" },
          out(`https://map.naver.com/p/search/${query}`, "네이버지도"),
          out(`https://map.kakao.com/link/search/${query}`, "카카오맵"),
          p.address && h("button", { type: "button", onclick: () => copy(p.address, "주소를 복사했어요") }, "주소 복사"),
          p.phone && h("a", { href: `tel:${p.phone.replace(/[^0-9+]/g, "")}` }, "전화"),
          /^https?:\/\//i.test(p.link || "") && out(p.link, "링크")));
    }),
    ...(data.places.length ? [] : [h("p", { className: "empty" }, "아직 장소가 없어요.")]));
}

// ---------- 사람 ----------

function memberForm(member) {
  openForm({
    title: member ? "이름 수정" : "팀원 추가",
    fields: [{ key: "name", label: "이름 또는 별명", value: member?.name, maxLength: 12, required: true }],
    async onSave({ name }) {
      if (!name) return "이름을 입력해 주세요.";
      if (data.members.some((m) => m.name === name && m.id !== member?.id)) return "같은 이름이 이미 있어요.";
      const id = member?.id ?? newId();
      await store.put("members", { id, name, order: member?.order ?? Date.now() });
      if (!me) setMe(id);
    },
    onDelete: member && (async () => {
      const used = data.expenses.some((e) => e.payer === member.id || e.participants.includes(member.id));
      if (used) { toast("정산 내역에 있는 사람은 지울 수 없어요"); return; }
      for (const poll of data.polls) {
        if (member.id in (poll.votes || {})) await store.vote(poll.id, member.id, null);
      }
      await store.remove("members", member.id);
    }),
  });
}

function setMe(id) {
  me = id;
  writeLocal("som-trip-me", id);
  render();
}

function peopleBar() {
  return h("div", { className: "people" },
    members().map((m) => h("button", { type: "button", className: "person", onclick: () => memberForm(m) }, m.name)),
    h("button", { type: "button", className: "btn ghost", onclick: () => memberForm() }, "+ 팀원"));
}

// ---------- 투표 ----------

function pollForm(poll) {
  openForm({
    title: poll ? "투표 수정" : "투표 만들기",
    fields: [
      { key: "question", label: "질문", value: poll?.question, required: true },
      { key: "options", label: "보기 (한 줄에 하나)", type: "textarea", rows: 5, value: poll?.options.join("\n") },
    ],
    async onSave(v) {
      const options = [...new Set(v.options.split("\n").map((s) => s.trim()).filter(Boolean))];
      if (!v.question) return "질문을 입력해 주세요.";
      if (options.length < 2) return "보기를 두 개 이상 적어 주세요.";
      // 표는 보기 글자로 저장한다. 보기를 바꾸면 그 보기의 표만 빠진다.
      const votes = Object.fromEntries(Object.entries(poll?.votes ?? {}).filter(([, o]) => options.includes(o)));
      await store.put("polls", { id: poll?.id ?? newId(), order: poll?.order ?? Date.now(), question: v.question, options, votes });
    },
    onDelete: poll && (() => store.remove("polls", poll.id)),
  });
}

function renderPolls() {
  const who = data.members.some((m) => m.id === me) ? me : "";
  const picker = h("select", { onchange: (e) => setMe(e.target.value) },
    h("option", { value: "" }, "이름을 골라 주세요"),
    members().map((m) => h("option", { value: m.id }, m.name)));
  picker.value = who;

  $("view-poll").replaceChildren(
    head("투표", "+ 투표", () => pollForm()),
    h("div", { className: "card" }, peopleBar(),
      h("label", { className: "field" }, "이 휴대폰으로 투표하는 사람", picker)),
    ...[...data.polls].sort(byOrder).map((poll) => {
      const votes = Object.entries(poll.votes || {}).filter(([id]) => data.members.some((m) => m.id === id));
      return h("article", { className: "card" },
        h("div", { className: "row" }, h("p", { className: "title grow" }, poll.question), editButton(() => pollForm(poll))),
        poll.options.map((option) => {
          const voters = votes.filter(([, o]) => o === option).map(([id]) => nameOf(id));
          const mine = Boolean(who) && poll.votes?.[who] === option;
          const bar = h("i");
          bar.style.width = votes.length ? `${(voters.length / votes.length) * 100}%` : "0";
          return h("button", {
            type: "button", className: mine ? "option mine" : "option", ariaPressed: String(mine),
            onclick: () => who ? store.vote(poll.id, who, mine ? null : option) : toast("먼저 내 이름을 골라 주세요"),
          }, bar, h("span", {}, h("b", {}, mine ? `✓ ${option}` : option), h("b", {}, `${voters.length}`)),
            voters.length ? h("small", { className: "voters" }, voters.join(", ")) : null);
        }));
    }));
}

// ---------- 정산 ----------

function expenseForm(expense) {
  if (!data.members.length) { toast("먼저 팀원을 추가해 주세요"); return; }
  const people = members().map((m) => [m.id, m.name]);
  openForm({
    title: expense ? "지출 수정" : "지출 추가",
    fields: [
      { key: "title", label: "어디에 썼나요", value: expense?.title, required: true },
      { key: "amount", label: "금액 (원)", type: "number", value: expense?.amount, required: true },
      { key: "payer", label: "결제한 사람", type: "select", options: people, value: expense?.payer ?? (data.members.some((m) => m.id === me) ? me : people[0][0]) },
      { key: "participants", label: "나눠 낼 사람", type: "checks", options: people, value: expense?.participants ?? people.map(([id]) => id) },
    ],
    async onSave(v) {
      const amount = Number(v.amount);
      if (!v.title) return "항목을 입력해 주세요.";
      if (!Number.isInteger(amount) || amount <= 0) return "금액은 1원 이상의 정수로 적어 주세요.";
      if (!v.participants.length) return "나눠 낼 사람을 골라 주세요.";
      await store.put("expenses", { id: expense?.id ?? newId(), order: expense?.order ?? Date.now(), ...v, amount });
    },
    onDelete: expense && (() => store.remove("expenses", expense.id)),
  });
}

function renderMoney() {
  const list = [...data.expenses].sort(byOrder);
  const total = list.reduce((sum, e) => sum + e.amount, 0);
  const moves = transfers(list);
  const mine = balances(list)[me];
  const text = moves.map((t) => `${nameOf(t.from)} → ${nameOf(t.to)} ${won(t.amount)}`).join("\n");

  $("view-money").replaceChildren(
    head("경비 정산", "+ 지출", () => expenseForm()),
    h("div", { className: "card" }, peopleBar()),
    h("div", { className: "card" },
      h("p", { className: "memo" }, "총 지출"),
      h("p", { className: "total" }, won(total)),
      mine !== undefined && mine !== 0 && h("p", { className: "memo" },
        `${nameOf(me)} 님은 ${won(Math.abs(mine))}을 ${mine > 0 ? "받으면" : "보내면"} 돼요.`),
      moves.map((t) => h("div", { className: "transfer" },
        h("span", {}, `${nameOf(t.from)} → ${nameOf(t.to)}`),
        h("span", { className: "amount" }, won(t.amount)))),
      moves.length ? h("button", { type: "button", className: "btn ghost wide", onclick: () => copy(`[SOM 여행 정산]\n${text}`, "정산 결과를 복사했어요") }, "결과 복사") : null),
    ...list.map((e) => h("article", { className: "card" },
      h("div", { className: "row" },
        h("div", { className: "grow" },
          h("p", { className: "title" }, e.title),
          h("p", { className: "memo" }, `${nameOf(e.payer)} 결제 · ${e.participants.length}명`)),
        h("span", { className: "amount" }, won(e.amount)),
        editButton(() => expenseForm(e))))),
    ...(list.length ? [] : [h("p", { className: "empty" }, "회 값, 기름값부터 적어 보세요.")]));
}

// ---------- 화면 ----------

function render() {
  renderPlans();
  renderPlaces();
  renderPolls();
  renderMoney();
}

function showTab(tab) {
  for (const button of $("tabs").children) {
    if (button.dataset.tab === tab) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  for (const name of ["plan", "place", "poll", "money"]) $(`view-${name}`).hidden = name !== tab;
  scrollTo(0, 0);
}

function renderDday() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
  const days = Math.round((Date.parse(TRIP_DATE) - Date.parse(today)) / 86400000);
  $("dday").textContent = days > 0 ? `D-${days}` : days === 0 ? "D-DAY" : "다녀왔어요";
}

function notice(message) {
  $("notice").textContent = message;
  $("notice").hidden = false;
}

/** 공유 모드인데 주소에 여행방 열쇠가 없을 때. */
function showGate() {
  $("tabs").hidden = true;
  for (const name of ["plan", "place", "poll", "money"]) $(`view-${name}`).hidden = true;
  const last = readLocal("som-trip-id");
  const go = (id) => { location.hash = `t=${id}`; location.reload(); };
  $("view-gate").hidden = false;
  $("view-gate").replaceChildren(h("div", { className: "card" },
    h("p", { className: "title" }, "초대 링크로 들어와 주세요"),
    h("p", { className: "memo" }, "팀원에게 받은 링크로 열면 같은 내용이 보여요."),
    h("div", { className: "actions" },
      last && h("button", { type: "button", className: "btn", onclick: () => go(last) }, "내 여행방 열기"),
      h("button", {
        type: "button", className: "btn ghost",
        onclick: () => { if (confirm("새 여행방을 만들까요? 이미 만든 방이 있다면 그 링크를 써 주세요.")) go(newId(24)); },
      }, "새 여행방 만들기"))));
}

async function start() {
  renderDday();
  $("tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) showTab(b.dataset.tab); };
  addEventListener("hashchange", () => location.reload());

  const tripId = tripIdFromUrl();
  if (shared && !tripId) { showGate(); return; }
  if (shared) {
    writeLocal("som-trip-id", tripId);
    $("share").hidden = false;
    $("share").onclick = () => copy(location.href, "초대 링크를 복사했어요");
  } else {
    notice("지금은 이 기기에만 저장돼요. 팀원과 함께 쓰려면 Firebase 연결이 필요해요.");
  }

  const fail = (error) => {
    console.error(error);
    notice("저장 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.");
  };
  try {
    store = await createStore(tripId, (col, items) => { data[col] = items; render(); }, fail);
    render();
  } catch (error) {
    fail(error);
  }
}

start();
