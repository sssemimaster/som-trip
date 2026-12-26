import { createStore, newId, shared, tripIdFromUrl, EAGER } from "./store.js";
import { TRIP_DATE } from "./seed.js";
import { $, h, state, member, pickMe, copy, readLocal, writeLocal } from "./ui.js";
import { renderHome, tick } from "./home.js";
import { renderPlans, addShared } from "./plans.js";
import { renderSocial } from "./social.js";
import { renderPhotos } from "./photos.js";
import { renderMoney } from "./money.js";
import { renderRec } from "./rec.js";
import { stopPlayer } from "./quiz.js";
import { renderPlay } from "./games.js";

const VIEWS = { home: renderHome, plan: renderPlans, talk: renderSocial, photo: renderPhotos, money: renderMoney, play: renderPlay, rec: renderRec };
let tab = "home";

/** 보이는 화면만 다시 그린다. */
function render() {
  $("me").textContent = member(state.me) ? `👤 ${member(state.me).name}` : "👤 내 이름 고르기";
  $("me").classList.toggle("unset", !member(state.me));
  VIEWS[tab]();
  $("stage").refresh?.();
}
state.rerender = render;

function showTab(next) {
  tab = next;
  if (tab !== "rec") stopPlayer();
  for (const button of $("tabs").children) {
    if (button.dataset.tab === tab) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  for (const name of Object.keys(VIEWS)) $(`view-${name}`).hidden = name !== tab;
  // 사진은 용량이 커서 사진 탭을 처음 열 때 받아 온다.
  if (tab === "photo") state.store?.watch("photos");
  if (state.store) render();
  document.body.dataset.tab = tab;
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
  $("me").hidden = true;
  for (const name of Object.keys(VIEWS)) $(`view-${name}`).hidden = true;
  const last = readLocal("som-trip-id");
  const go = (id) => { location.hash = `t=${id}`; };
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

/** 다른 앱에서 '공유'로 보낸 글. 읽은 뒤에는 주소에서 지운다. */
function readShare() {
  const query = new URLSearchParams(location.search);
  const text = query.get("text") || query.get("title") || "";
  const url = query.get("url") || "";
  if (!text && !url) return "";
  history.replaceState(null, "", location.pathname + location.hash);
  return text.includes(url) ? text : `${text}\n${url}`;
}

function installable() {
  document.head.append(h("link", { rel: "manifest", href: "manifest.webmanifest" }));
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    const button = $("install");
    button.hidden = false;
    button.onclick = () => { button.hidden = true; event.prompt(); };
  });
}

async function start() {
  renderDday();
  $("tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) showTab(b.dataset.tab); };
  $("me").onclick = () => state.store && pickMe();
  addEventListener("hashchange", () => location.reload());
  setInterval(() => { if (tab === "home") tick(); }, 1000);

  // 안드로이드에서 앱으로 설치하면 네이버지도의 '공유'를 받을 수 있다.
  // (아이폰은 지원하지 않고, 설치 파일이 있으면 홈 화면 아이콘이 방 주소를 잃으므로 안드로이드에만 붙인다.)
  if (/Android/i.test(navigator.userAgent)) installable();
  let incoming = readShare();
  // 설치한 앱이나 공유로 열면 주소에 방 열쇠가 없으므로 마지막 방을 연다.
  const last = readLocal("som-trip-id");
  if (shared && !tripIdFromUrl() && last) history.replaceState(null, "", `${location.pathname}#t=${last}`);

  const tripId = tripIdFromUrl();
  if (shared && !tripId) { showGate(); return; }
  if (shared) {
    writeLocal("som-trip-id", tripId);
    $("share").hidden = false;
    $("share").onclick = () => copy(location.href, "초대 링크를 복사했어요");
  } else {
    notice("지금은 이 기기에만 저장돼요.");
  }

  const fail = (error) => {
    console.error(error);
    notice(error?.code === "permission-denied"
      ? "저장 권한이 없어요. Firebase 규칙을 새 내용으로 게시해 주세요."
      : `문제가 생겼어요. 새로고침해 주세요. (${error?.code ?? error?.message ?? "알 수 없는 오류"})`);
  };
  try {
    state.store = await createStore(tripId, (col, items) => {
      state.data[col] = items;
      render();
      if (col === "places" && incoming) {
        const text = incoming;
        incoming = "";
        showTab("plan");
        addShared(text);
      }
    }, fail);
    for (const col of EAGER) state.store.watch(col);
    showTab(tab);
  } catch (error) {
    fail(error);
  }
}

start();
