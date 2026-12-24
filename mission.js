// 히든 미션. 미션은 받는 사람의 휴대폰 열쇠로만 풀리게 암호화해 저장하므로,
// 나눠 주기 버튼을 누른 사람도, 데이터베이스를 열어 본 사람도 남의 미션을 읽을 수 없다.
import { newId } from "./store.js";
import { encryptBytes, decryptBytes, toBase64, fromBase64 } from "./secret.js";
import { h, state, member, members, nameOf, requireMe, openForm, openStage, readLocal, writeLocal, toast, when, whoAmI } from "./ui.js";
import { random, shuffle, color, buzz, confetti } from "./fx.js";

export const TEMPLATES = [
  "{t} 님이 안경 벗은 모습 사진 찍기 (안경이 없으면 눈 감은 모습)",
  "{t} 님과 서로 다른 포즈로 셀카 3장 찍기",
  "{t} 님 입에서 \"고마워\"가 나오게 하기",
  "{t} 님 입에서 \"배고파\"가 나오게 하기",
  "{t} 님에게 방어 한 점 자연스럽게 먹여 주기",
  "{t} 님의 뒷모습 인생샷 찍기",
  "{t} 님이 크게 웃는 순간 사진 찍기",
  "{t} 님과 눈치채지 못하게 하이파이브 3번 하기",
  "{t} 님 칭찬 3번 하기",
  "{t} 님 말투를 3번 따라 하기",
  "{t} 님에게 음료를 2번 따라 주기",
  "{t} 님이 노래를 흥얼거리게 만들기",
  "{t} 님과 똑같은 포즈로 사진 남기기",
  "{t} 님에게 별명을 지어 주고 5번 부르기",
  "{t} 님의 어릴 적 장래 희망 알아내기",
  "{t} 님의 올해 가장 잘한 일 알아내기",
  "{t} 님 입에서 \"대박\"이 나오게 하기",
  "{t} 님이 브이 하는 사진 찍기",
  "{t} 님에게 가위바위보 3번 이기기",
  "{t} 님과 건배 3번 하기 (음료도 인정)",
  "{t} 님이 \"인정\"이라고 말하게 하기",
  "{t} 님에게 어깨 주물러 주기",
  "{t} 님 옆자리에 3번 앉기",
  "{t} 님이 먼저 사진 찍자고 하게 만들기",
  "{t} 님의 새해 목표 알아내기",
  "{t} 님이 추천하는 노래 1곡 알아내기",
  "{t} 님에게 몰래 간식 하나 챙겨 주기",
  "{t} 님이 점프하는 순간 사진 찍기",
  "{t} 님에게 \"왜 이렇게 잘해 줘?\" 소리 듣기",
  "{t} 님과 함께 바다 배경 사진 찍기",
  "{t} 님이 손 하트 하게 만들기",
  "{t} 님에게 휴대폰 사진 1장 찍어 달라고 부탁하기",
];

/**
 * 한 사람에게 per 개씩. 대상은 원 모양으로 돌려 정하므로 자기 자신이 걸리지 않고,
 * 전원이 참여하면 모두가 똑같이 per 번씩 대상이 된다. 같은 문구는 두 번 나오지 않는다.
 */
export function assign(targets, players, per, texts, pick = random) {
  const order = shuffle(targets, pick);
  const n = order.length;
  const shifts = shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1), pick).slice(0, per);
  const pool = shuffle(texts, pick);
  let used = 0;
  return Object.fromEntries(players.map((id) => {
    const at = order.indexOf(id);
    return [id, shifts.map((s) => ({ target: order[(at + s) % n], text: pool[used++] }))];
  }));
}

// ---------- 열쇠 ----------
const CURVE = { name: "ECDH", namedCurve: "P-256" };
const newPair = () => crypto.subtle.generateKey(CURVE, true, ["deriveKey"]);
const exportKey = async (key) => JSON.stringify(await crypto.subtle.exportKey("jwk", key));
const publicKey = (text) => crypto.subtle.importKey("jwk", JSON.parse(text), CURVE, false, []);
const privateKey = (text) => crypto.subtle.importKey("jwk", JSON.parse(text), CURVE, false, ["deriveKey"]);
const sharedKey = (theirs, mine) => crypto.subtle.deriveKey({ name: "ECDH", public: theirs }, mine, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

export async function sealFor(pub, value) {
  const once = await newPair();
  const key = await sharedKey(await publicKey(pub), once.privateKey);
  const { iv, data } = await encryptBytes(key, new TextEncoder().encode(JSON.stringify(value)));
  return { epk: await exportKey(once.publicKey), iv, data: toBase64(data) };
}

export async function openWith(priv, sealed) {
  try {
    const key = await sharedKey(await publicKey(sealed.epk), await privateKey(priv));
    return JSON.parse(new TextDecoder().decode(await decryptBytes(key, sealed.iv, fromBase64(sealed.data))));
  } catch {
    return null;
  }
}

const slot = (memberId) => `som-trip-mission-${memberId}`;
const doc = (id) => state.data.missions.find((d) => d.id === id);
const keyDoc = (memberId) => doc(`key-${memberId}`);
const joined = () => members().filter((m) => keyDoc(m.id));
const ideas = () => state.data.missions.filter((d) => d.type === "idea").map((d) => d.text);
/** 이번 판의 내 진행 상황. 지난 판의 기록은 무시한다. */
const progress = (memberId, round) => {
  const saved = doc(`st-${memberId}`);
  return saved && saved.round === round.no ? saved : { done: [], shown: null };
};
const saveProgress = (memberId, round, change) => state.store.put("missions",
  { id: `st-${memberId}`, type: "state", round: round.no, done: [], shown: null, ...progress(memberId, round), ...change });

async function join() {
  if (!requireMe()) return;
  const me = state.me;
  if (keyDoc(me) && !confirm(`${nameOf(me)} 님은 다른 휴대폰(또는 브라우저)에서 참여했어요. 이 기기로 바꾸면 미션을 다시 나눠야 볼 수 있어요. 바꿀까요?`)) return;
  const pair = await newPair();
  writeLocal(slot(me), await exportKey(pair.privateKey));
  if (!readLocal(slot(me))) { toast("이 브라우저는 저장이 막혀 있어요. 시크릿 모드를 꺼 주세요"); return; }
  await state.store.put("missions", { id: `key-${me}`, type: "key", memberId: me, pub: await exportKey(pair.publicKey) });
  toast("참여했어요");
}

async function deal(per) {
  const players = joined().map((m) => m.id);
  const targets = members().map((m) => m.id);
  if (players.length < 2) { toast("두 명 이상 참여해야 나눌 수 있어요"); return; }
  const count = Math.min(per, targets.length - 1);
  const pool = [...new Set([...TEMPLATES, ...ideas()])];
  if (pool.length < players.length * count) { toast("미션이 모자라요. 한 사람당 수를 줄여 주세요"); return; }
  const plan = assign(targets, players, count, pool);
  const sealed = {};
  for (const id of players) {
    sealed[id] = await sealFor(keyDoc(id).pub, plan[id].map((m) => m.text.replaceAll("{t}", nameOf(m.target))));
  }
  await state.store.put("missions", { id: "round", type: "round", no: newId(), at: Date.now(), per: count, sealed });
  toast("미션을 나눠 줬어요. 각자 확인하세요");
}

function ideaForm() {
  openForm({
    title: "미션 아이디어 넣기",
    fields: [{ key: "text", label: "대상 자리는 {t} 로 적어요", value: "{t} 님 ", maxLength: 60 }],
    async onSave({ text }) {
      if (!text.includes("{t}")) return "대상이 들어갈 자리에 {t} 를 넣어 주세요.";
      await state.store.put("missions", { id: `idea-${newId()}`, type: "idea", text });
      toast("넣었어요. 뽑힐지는 운에 맡기기");
    },
  });
}

/** 꾹 누르고 있는 동안에만 미션이 보인다. 옆 사람이 못 보게. */
function secretCard(texts) {
  const front = h("p", { className: "secret-front" }, "🤫 여기를 꾹 누르고 있으면 내 미션이 보여요");
  const list = h("ol", { className: "secret-list", hidden: true }, texts.map((t) => h("li", {}, t)));
  const card = h("button", { type: "button", className: "secret" }, front, list);
  const show = (on) => { front.hidden = on; list.hidden = !on; card.classList.toggle("open", on); };
  card.onpointerdown = () => { buzz(20); show(true); };
  card.onpointerup = card.onpointercancel = card.onpointerleave = () => show(false);
  card.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(list.hidden); } };
  card.onblur = () => show(false);
  card.oncontextmenu = (e) => e.preventDefault();
  return card;
}

export function openMission() {
  const body = h("div", { className: "mission-game" });
  const stage = openStage("히든 미션", body);
  let per = 2, token = 0;

  async function draw() {
    const mine = ++token;
    const me = member(state.me);
    const round = doc("round");
    const key = me && readLocal(slot(me.id));
    const texts = round?.sealed[me?.id] && key ? await openWith(key, round.sealed[me.id]) : null;
    if (mine !== token || !body.isConnected) return;

    const players = joined();
    const out = [
      h("div", { className: "mission-intro" },
        h("p", {}, "여행이 끝날 때까지 수행해야 하는 ", h("b", {}, "비밀 미션"), "이에요."),
        h("p", { className: "mission-example" }, h("span", {}, "예시"), "○○ 님이 안경 벗은 모습 사진 찍기")),
      ...(me ? [whoAmI("님의 미션 화면")] : []),
      h("p", { className: "stage-help" }, "각자 자기 휴대폰에서 참여한 뒤 한 명이 '나눠 주기'를 눌러요. 미션은 받은 사람 휴대폰에서만 열려요."),
      h("div", { className: "people" }, members().map((m) => h("span", { className: keyDoc(m.id) ? "joined on" : "joined" }, keyDoc(m.id) ? `✓ ${m.name}` : m.name))),
    ];
    if (!me || !keyDoc(me.id) || !key) {
      out.push(h("button", { type: "button", className: "btn wide", onclick: () => join().then(draw) }, me ? `${me.name} (으)로 참여하기` : "내 이름 고르고 참여하기"));
    }

    if (round && me) {
      if (texts) {
        const mineNow = progress(me.id, round);
        out.push(secretCard(texts),
          h("div", { className: "done-row" }, texts.map((_, i) => h("button", {
            type: "button", className: mineNow.done[i] ? "person on" : "person", ariaPressed: String(Boolean(mineNow.done[i])),
            onclick: () => {
              const done = texts.map((__, k) => Boolean(mineNow.done[k]));
              done[i] = !done[i];
              if (done[i]) { confetti(); buzz([60, 40, 120]); }
              saveProgress(me.id, round, { done });
            },
          }, mineNow.done[i] ? `✓ ${i + 1}번 성공` : `${i + 1}번 성공 체크`))),
          mineNow.shown ? h("p", { className: "tip" }, "내 미션을 공개했어요.") : h("button", {
            type: "button", className: "btn ghost wide",
            onclick: () => confirm("내 미션을 모두에게 공개할까요? 되돌릴 수 없어요.") && saveProgress(me.id, round, { shown: texts }),
          }, "여행 끝! 내 미션 공개하기"));
      } else if (keyDoc(me.id) && key) {
        out.push(h("p", { className: "empty" }, round.sealed[me.id] ? "이 휴대폰에서는 지금 판의 미션을 열 수 없어요. 다시 나눠 주세요." : "이번 판이 나뉜 뒤에 참여했어요. 다시 나눠야 받을 수 있어요."));
      }
    }

    if (round) {
      const ids = Object.keys(round.sealed).filter((id) => member(id));
      out.push(h("h3", {}, `진행 상황 (${when(round.at)}에 나눔)`),
        h("ul", { className: "ladder-result" }, ids.map((id) => {
          const s = progress(id, round);
          const count = s.done.filter(Boolean).length;
          const li = h("li", {}, h("b", {}, nameOf(id)), h("span", {}, `${"●".repeat(count)}${"○".repeat(Math.max(0, round.per - count))}`),
            s.shown && h("ul", {}, s.shown.map((t, i) => h("li", {}, `${s.done[i] ? "✓ " : "✗ "}${t}`))));
          li.style.setProperty("--c", color(ids.indexOf(id)));
          return li;
        })));
    }

    const label = h("b", {}, `${per}개`);
    const step = (d) => { per = Math.min(3, Math.max(1, per + d)); label.textContent = `${per}개`; };
    out.push(
      h("div", { className: "stepper" }, "한 사람당",
        h("button", { type: "button", ariaLabel: "줄이기", onclick: () => step(-1) }, "−"), label,
        h("button", { type: "button", ariaLabel: "늘리기", onclick: () => step(1) }, "+")),
      h("button", {
        type: "button", className: round ? "btn ghost wide" : "btn wide", disabled: players.length < 2,
        onclick: (e) => {
          if (round && !confirm("새로 나누면 모두의 미션이 바뀌고 성공 체크도 처음부터예요. 나눌까요?")) return;
          e.target.disabled = true;
          deal(per);
        },
      }, round ? "새 미션 다시 나누기" : `미션 나눠 주기 (${players.length}명 참여)`),
      h("button", { type: "button", className: "btn ghost wide", onclick: ideaForm }, "+ 미션 아이디어 넣기"));
    body.replaceChildren(...out);
  }
  stage.refresh = draw;
  draw();
}
