// 첫 화면: 다음 일정, 이동 경로, 역할 분담.
import { $, h, state, byOrder, members, memberForm, head, editButton } from "./ui.js";
import { placeOf, sharePlace } from "./plans.js";
import { mapUrl } from "./naver.js";
import { TRIP_DATE } from "./seed.js";

const sorted = () => [...state.data.plans].sort((a, b) => a.day.localeCompare(b.day) || byOrder(a, b));
const startOf = (p) => (p.time ? Date.parse(`${p.day}T${p.time}:00+09:00`) : null);

/** 시작 시각이 지난 일정 가운데 가장 뒤의 것부터, 완료하지 않은 첫 일정. */
export function currentPlan(list, now = Date.now()) {
  let started = 0;
  list.forEach((p, i) => { if (startOf(p) !== null && startOf(p) <= now) started = i; });
  return list.slice(started).find((p) => !p.done) ?? null;
}

function remaining(ms) {
  const s = Math.floor(ms / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const days = Math.floor(s / 86400);
  return `${days ? `${days}일 ` : ""}${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** 매초 남은 시간 글자만 바꾼다. 시작 시각이 지나는 순간에는 화면을 다시 그린다. */
export function tick() {
  const el = $("countdown");
  if (!el) return;
  const left = Number(el.dataset.at) - Date.now();
  if (left <= 0) renderHome(); else el.textContent = remaining(left);
}

const dayLabel = (day) => new Date(`${day}T00:00:00+09:00`)
  .toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", timeZone: "Asia/Seoul" });

function ticket(list) {
  const now = currentPlan(list);
  if (!now) return h("div", { className: "ticket" }, h("div", { className: "ticket-main" }, h("p", { className: "next-title" }, list.length ? "모든 일정을 마쳤어요" : "일정을 추가해 주세요")));
  const at = startOf(now);
  const upcoming = at !== null && at > Date.now();
  const after = list.slice(list.indexOf(now) + 1).filter((p) => !p.done).slice(0, 2);
  const countdown = upcoming && h("p", { className: "countdown", id: "countdown" }, remaining(at - Date.now()));
  if (countdown) countdown.dataset.at = at;
  const place = placeOf(now);
  return h("div", { className: "ticket" },
    h("div", { className: "ticket-main" },
      h("p", { className: "next-time" }, h("b", {}, upcoming ? "다음 일정" : "지금 할 일"), ` ${dayLabel(now.day)} ${now.time || ""}`),
      h("p", { className: "next-title" }, now.title),
      now.memo && h("p", { className: "next-memo" }, now.memo),
      countdown,
      !upcoming && h("button", { type: "button", className: "btn", onclick: () => state.store.put("plans", { ...now, done: true }) }, "완료하고 다음으로")),
    h("div", { className: "ticket-stub" },
      place && h("div", { className: "stub-row" },
        h("span", { className: "grow" }, place.name),
        h("a", { className: "naver-btn", href: mapUrl(place), target: "_blank", rel: "noopener noreferrer" }, "네이버지도"),
        h("button", { type: "button", className: "stub-share", onclick: () => sharePlace(place) }, "공유")),
      after.length ? h("ul", { className: "after" }, after.map((p) => h("li", {}, h("span", {}, p.time || "이어서"), p.title))) : null));
}

// 장소 이름이나 할 일에 든 말로 그림을 고른다. 위에서부터 먼저 맞는 것을 쓴다.
const ICONS = [[/마트|장보기|슈퍼|편의점|시장 보기/, "🛒"], [/수산|횟집|회 사|방어/, "🐟"], [/펜션|숙소|호텔|리조트|체크인/, "🏡"], [/카페/, "☕"], [/식당|맛집|고기|점심|저녁/, "🍽️"], [/구청|역|만나|집합/, "🏛️"]];
const BY_CATEGORY = { 모임: "🏛️", 장보기: "🛒", 숙소: "🏡", 맛집: "🍽️", 놀거리: "🎡" };

/** 가는 날 일정 가운데 장소가 있는 것을 순서대로. 같은 곳이 이어지면 하나로 본다. */
function stopsOf(list) {
  const stops = [];
  for (const plan of list.filter((p) => p.day === TRIP_DATE)) {
    const place = placeOf(plan);
    if (!place) continue;
    const last = stops.at(-1);
    if (last?.place.id === place.id) { last.done = plan.done; continue; }
    const words = `${place.name} ${plan.title}`;
    stops.push({
      place,
      done: plan.done,
      name: place.name.replace(/\s*\(.*?\)/g, "").trim() || plan.title,
      icon: ICONS.find(([pattern]) => pattern.test(words))?.[1] ?? BY_CATEGORY[place.category] ?? "📍",
    });
  }
  return stops;
}

/** 이동 경로 위에 자동차를 둔다. 완료한 일정만큼 앞으로 간다. */
function route(list) {
  const stops = stopsOf(list);
  if (stops.length < 2) return null;
  let at = 0;
  stops.forEach((stop, i) => { if (stop.done) at = Math.min(i + 1, stops.length - 1); });
  const car = h("span", { className: "car" }, "🚗");
  car.style.setProperty("--at", at / (stops.length - 1));
  const track = h("div", { className: "track" },
    h("div", { className: "road" }, car),
    h("ol", {}, stops.map((stop, i) => h("li", { className: i <= at ? "passed" : "" }, h("span", {}, stop.icon), stop.name))));
  track.style.setProperty("--n", stops.length);
  return h("div", { className: "card route" }, track);
}

export function renderHome() {
  const list = sorted();
  const team = members();
  $("view-home").replaceChildren(...[
    ticket(list),
    route(list),
    head("역할 분담", "+ 팀원", () => memberForm()),
    ...team.map((m, i) => {
      const card = h("article", { className: m.ready ? "card role ready" : "card role" },
        h("div", { className: "avatar" }, m.name.slice(-2)),
        h("div", { className: "grow" },
          h("p", { className: "title" }, m.name, m.role && h("span", { className: "tag" }, m.role)),
          m.task && h("p", { className: "memo" }, m.task),
          h("button", { type: "button", className: "ready-btn", onclick: () => state.store.put("members", { ...m, ready: !m.ready }) },
            m.ready ? "✓ 준비 완료" : "준비 완료 체크")),
        editButton(() => memberForm(m)));
      card.style.setProperty("--i", i);
      return card;
    }),
    ...(team.length ? [] : [h("p", { className: "empty" }, "팀원을 추가하면 직책과 준비물이 여기에 보여요.")]),
  ].filter(Boolean));
}
