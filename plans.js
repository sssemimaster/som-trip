// 일정과 장소.
import { newId } from "./store.js";
import { TRIP_DATE } from "./seed.js";
import { $, h, state, byOrder, openForm, head, editButton, segmented, copy } from "./ui.js";

let sub = "plan";
const CATEGORIES = ["모임", "장보기", "숙소", "맛집", "놀거리", "기타"];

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
        : 2000 + state.data.plans.filter((p) => p.day === v.day).length;
      await state.store.put("plans", { id: plan?.id ?? newId(), ...v, order, done: plan?.done ?? false });
    },
    onDelete: plan && (() => state.store.remove("plans", plan.id)),
  });
}

function planList() {
  const { plans } = state.data;
  const days = [...new Set(plans.map((p) => p.day))].sort();
  const label = (day) => new Date(`${day}T00:00:00+09:00`)
    .toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });
  return [
    head("여행 일정", "+ 일정", () => planForm()),
    ...days.map((day) => h("div", { className: "timeline" }, h("h3", {}, label(day)),
      plans.filter((p) => p.day === day).sort(byOrder).map((p) =>
        h("article", { className: p.done ? "card done" : "card" },
          h("span", { className: "time" }, p.time || "이어서"),
          h("div", { className: "grow" },
            h("p", { className: "title" }, p.title),
            p.memo && h("p", { className: "memo" }, p.memo),
            h("button", { type: "button", className: "ready-btn", onclick: () => state.store.put("plans", { ...p, done: !p.done }) }, p.done ? "✓ 완료" : "완료 체크")),
          editButton(() => planForm(p)))))),
  ];
}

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
      await state.store.put("places", { id: place?.id ?? newId(), order: place?.order ?? Date.now(), ...v });
    },
    onDelete: place && (() => state.store.remove("places", place.id)),
  });
}

function placeList() {
  const out = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer" }, text);
  return [
    head("장소 모음", "+ 장소", () => placeForm()),
    ...[...state.data.places].sort(byOrder).map((p) => {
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
  ];
}

export function renderPlans() {
  $("view-plan").replaceChildren(
    segmented([["plan", "일정"], ["place", "장소"]], sub, (key) => { sub = key; renderPlans(); }),
    ...(sub === "plan" ? planList() : placeList()));
}
