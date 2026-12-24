// 일정과 장소.
import { newId } from "./store.js";
import { parseShare, mapUrl, isNaverLink } from "./naver.js";
import { TRIP_DATE } from "./seed.js";
import { holdToDrag, dragging } from "./drag.js";
import { $, h, state, byOrder, openForm, head, editButton, segmented, copy, toast } from "./ui.js";

let sub = "plan";
const CATEGORIES = ["모임", "장보기", "숙소", "맛집", "놀거리", "기타"];

const DEFAULT_PLACE = { "seed-meet": "seed-office", "seed-mart": "seed-emart", "seed-market": "seed-fish", "seed-arrive": "seed-pension" };
export function placeOf(plan) {
  const id = plan.placeId ?? DEFAULT_PLACE[plan.id];
  return state.data.places.find((p) => p.id === id) ?? null;
}

export async function sharePlace(p) {
  const url = mapUrl(p);
  const text = [p.name, p.address].filter(Boolean).join("\n");
  if (navigator.share) {
    try { await navigator.share({ title: p.name, text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  copy(`${text}\n${url}`, "장소를 복사했어요");
}

/** 일정 창 안의 장소 고르기: 저장된 장소를 고르거나, 네이버지도에서 찾아 복사한 링크를 붙여넣는다. */
function placePicker(currentId, shared, onPick) {
  let found = null;
  const select = h("select", { name: "placeId", ariaLabel: "저장된 장소" },
    h("option", { value: "" }, "없음"),
    [...state.data.places].sort(byOrder).map((p) => h("option", { value: p.id }, p.name)));
  select.value = currentId;
  const query = h("input", { type: "text", name: "query", maxLength: 40, placeholder: "장소 이름 (예: 노을앤바다 펜션)", ariaLabel: "네이버지도에서 찾을 이름" });
  const picked = h("div", { className: "picked", hidden: true });
  const manual = h("textarea", { name: "share", rows: 2, placeholder: "https://naver.me/… 여기에 붙여넣기", ariaLabel: "네이버지도 링크" });
  const noEnter = (e) => { if (e.key === "Enter") e.preventDefault(); };

  const clear = () => { found = null; picked.hidden = true; manual.value = ""; };
  const use = (text) => {
    const place = parseShare(text);
    if (!place.name && !place.link) { clear(); manual.value = text; return; }
    // 링크만 복사하면 이름이 없으니 찾을 때 적은 이름을 먼저 넣어 준다.
    place.name ||= query.value.trim();
    found = place;
    select.value = "";
    const name = h("input", { type: "text", name: "placeName", value: place.name, maxLength: 60, placeholder: "장소 이름을 적어 주세요", ariaLabel: "장소 이름", onkeydown: noEnter });
    name.oninput = () => { place.name = name.value.trim(); };
    name.onchange = () => onPick(place.name);
    picked.hidden = false;
    picked.replaceChildren(
      h("div", { className: "grow" }, h("small", {}, place.link ? "✓ 링크를 넣었어요" : "✓ 장소를 넣었어요"), name, place.address && h("small", {}, place.address)),
      h("button", { type: "button", className: "edit", onclick: clear }, "빼기"));
    if (place.name) onPick(place.name);
  };
  manual.oninput = () => use(manual.value);
  // 검색어 칸에서 Enter 를 누르면 저장이 아니라 검색을 한다.
  query.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); node.querySelector(".naver-btn").click(); } };
  select.onchange = () => {
    found = null;
    picked.hidden = true;
    if (select.value) onPick(select.selectedOptions[0].textContent);
  };

  const node = h("div", { className: "place-picker" },
    select,
    h("p", { className: "or" }, "새 장소를 네이버지도에서 가져오기"),
    h("div", { className: "search-row" }, query,
      h("button", {
        type: "button", className: "naver-btn",
        onclick: () => {
          const q = query.value.trim();
          if (!q) { toast("장소 이름을 적어 주세요"); query.focus(); return; }
          open(mapUrl({ name: q }), "_blank", "noopener");
        },
      }, "찾기")),
    h("p", { className: "tip" }, "지도에서 장소를 고르고 공유 → 링크를 복사한 뒤 돌아오세요."),
    manual,
    h("button", {
      type: "button", className: "btn ghost wide paste",
      onclick: async () => {
        try {
          const text = await navigator.clipboard.readText();
          if (!text.trim()) { toast("복사한 내용이 없어요"); return; }
          manual.value = text.trim();
          use(text);
        } catch {
          manual.focus();
          toast("위 칸을 길게 눌러 붙여넣어 주세요");
        }
      },
    }, "복사한 링크 붙여넣기"),
    picked);
  if (shared) use(shared);

  /** 저장할 장소 id. 새 장소는 장소 목록에도 함께 넣는다. */
  const resolve = async (title) => {
    if (!found) return select.value;
    found.name ||= title.slice(0, 60);
    const same = state.data.places.find((p) => (found.link && p.link === found.link) || (p.name === found.name && p.address === found.address));
    if (same) return same.id;
    const id = newId();
    await state.store.put("places", { id, order: Date.now(), category: "기타", name: found.name, address: found.address, phone: "", link: found.link, memo: "" });
    return id;
  };
  return { node, resolve, name: () => found?.name ?? (select.value ? select.selectedOptions[0].textContent : "") };
}

export function planForm(plan, shared = "") {
  const fill = (name) => {
    const title = document.querySelector("#dialog [name=title]");
    if (title && !title.value.trim()) title.value = name;
  };
  const picker = placePicker((plan && placeOf(plan)?.id) || "", shared, fill);
  openForm({
    title: plan ? "일정 수정" : "일정 추가",
    fields: [
      { key: "day", label: "날짜", type: "date", value: plan?.day ?? TRIP_DATE, required: true },
      { key: "time", label: "시간 (비워도 됨)", type: "time", value: plan?.time },
      { key: "title", label: "할 일 (비우면 장소 이름)", value: plan?.title },
      { key: "place", label: "장소", type: "node", node: picker.node, read: () => picker.resolve },
      { key: "memo", label: "메모", type: "textarea", value: plan?.memo },
    ],
    async onSave({ place, ...v }) {
      v.title ||= picker.name();
      if (!v.title) return "할 일이나 장소 이름을 적어 주세요.";
      v.placeId = await place(v.title);
      const [hh, mm] = v.time.split(":").map(Number);
      // 시간이 바뀌지 않았으면 기존 순서를 지키고, 시간이 없으면 그날 맨 뒤에 둔다.
      const order = plan && plan.time === v.time && plan.day === v.day ? plan.order
        : v.time ? hh * 60 + mm
        : 2000 + state.data.plans.filter((p) => p.day === v.day).length;
      await state.store.put("plans", { id: plan?.id ?? newId(), ...v, order, done: plan?.done ?? false });
    },
    onDelete: plan && (() => state.store.remove("plans", plan.id)),
  });
  if (shared) fill(picker.name());
}

/** 끌어다 놓은 자리의 앞뒤 일정 사이 값으로 순서를 정한다. 날짜가 다른 곳에 놓으면 날짜도 바뀐다. */
async function movePlan(card) {
  const list = card.parentElement;
  const day = list.dataset.day;
  const byId = (el) => state.data.plans.find((p) => p.id === el?.dataset.id);
  const plan = byId(card);
  if (!plan) return;
  const prev = byId(card.previousElementSibling?.dataset.id ? card.previousElementSibling : null);
  const next = byId(card.nextElementSibling);
  let order = prev && next ? (prev.order + next.order) / 2 : prev ? prev.order + 1 : next ? next.order - 1 : plan.order;
  // 사이에 끼울 틈이 없으면 그날 일정에 번호를 다시 매긴다.
  if (prev && next && !(prev.order < order && order < next.order)) {
    const ids = [...list.querySelectorAll(":scope > [data-id]")].map(byId);
    for (const [i, p] of ids.entries()) if (p && p.id !== plan.id) await state.store.put("plans", { ...p, order: i });
    order = ids.findIndex((p) => p.id === plan.id);
  }
  await state.store.put("plans", { ...plan, day, order });
  toast("순서를 바꿨어요");
}

function planCard(p) {
  const card = h("article", { className: p.done ? "card plan done" : "card plan" },
    h("span", { className: "time" }, p.time || "이어서"),
    h("div", { className: "grow" },
      h("p", { className: "title" }, p.title),
      p.memo && h("p", { className: "memo" }, p.memo),
      placeOf(p) && h("a", { className: "map-link", href: mapUrl(placeOf(p)), target: "_blank", rel: "noopener noreferrer" }, "네이버지도"),
      h("button", { type: "button", className: "ready-btn", onclick: () => state.store.put("plans", { ...p, done: !p.done }) }, p.done ? "✓ 완료" : "완료 체크")),
    editButton(() => planForm(p)));
  card.dataset.id = p.id;
  holdToDrag(card, () => [...document.querySelectorAll("#view-plan .timeline")], (el, moved) => {
    if (moved) movePlan(el).catch(() => toast("순서를 바꾸지 못했어요"));
    // 끄는 동안 미뤄 둔 새 내용을 그린다.
    renderPlans();
  });
  return card;
}

function planList() {
  const { plans } = state.data;
  const days = [...new Set(plans.map((p) => p.day))].sort();
  const label = (day) => new Date(`${day}T00:00:00+09:00`)
    .toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
  return [
    head("여행 일정", "+ 일정", () => planForm()),
    plans.length > 1 && h("p", { className: "tip" }, "일정을 꾹 누른 뒤 끌면 순서를 바꿀 수 있어요."),
    ...days.map((day) => {
      const list = h("div", { className: "timeline" }, h("h3", {}, label(day)),
        plans.filter((p) => p.day === day).sort(byOrder).map(planCard));
      list.dataset.day = day;
      return list;
    }),
  ].filter(Boolean);
}

function placeForm(place) {
  openForm({
    title: place ? "장소 수정" : "장소 추가",
    fields: [
      {
        key: "share", label: "네이버지도 링크(URL) 붙여넣기", type: "textarea", rows: 2,
        placeholder: "https://naver.me/…",
        onInput: (value, set) => { const found = parseShare(value); for (const key of ["name", "address", "link"]) if (found[key]) set(key, found[key]); },
      },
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
      const { share, ...fields } = v;
      await state.store.put("places", { id: place?.id ?? newId(), order: place?.order ?? Date.now(), ...fields });
    },
    onDelete: place && (() => state.store.remove("places", place.id)),
  });
}

function placeList() {
  const out = (href, text, cls = "") => h("a", { href, className: cls, target: "_blank", rel: "noopener noreferrer" }, text);
  return [
    head("장소", "+ 장소", () => placeForm()),
    h("p", { className: "tip" }, /Android/i.test(navigator.userAgent)
      ? "이 사이트를 크롬에서 앱으로 설치하면 네이버지도의 '공유'에서 바로 보낼 수 있어요."
      : "네이버지도에서 장소를 찾아 공유 → 복사한 뒤 '+ 장소'에 링크를 붙여넣으면 정확한 위치가 저장돼요."),
    ...[...state.data.places].sort(byOrder).map((p) => h("article", { className: "card" },
      h("div", { className: "row" },
        h("div", { className: "grow" },
          h("p", { className: "title" }, p.name, h("span", { className: "tag" }, p.category)),
          p.address && h("p", { className: "memo" }, p.address),
          p.memo && h("p", { className: "memo" }, p.memo)),
        editButton(() => placeForm(p))),
      h("div", { className: "links" },
        out(mapUrl(p), isNaverLink(p.link) ? "📍 네이버지도 (정확한 위치)" : "네이버지도", "naver"),
        h("button", { type: "button", onclick: () => sharePlace(p) }, "공유"),
        p.address && h("button", { type: "button", onclick: () => copy(p.address, "주소를 복사했어요") }, "주소 복사"),
        p.phone && h("a", { href: `tel:${p.phone.replace(/[^0-9+]/g, "")}` }, "전화"),
        /^https?:\/\//i.test(p.link || "") && !isNaverLink(p.link) && out(p.link, "링크")))),
  ];
}

/** 네이버지도 앱의 '공유'로 들어온 장소를 일정에 넣는다. */
export function addShared(text) {
  sub = "plan";
  planForm(undefined, text);
}

export function renderPlans() {
  if (dragging()) return; // 끄는 중에 다시 그리면 카드가 사라진다.
  $("view-plan").replaceChildren(
    segmented([["plan", "일정"], ["place", "장소"]], sub, (key) => { sub = key; renderPlans(); }),
    ...(sub === "plan" ? planList() : placeList()));
}
