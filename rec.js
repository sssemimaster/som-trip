// 레크레이션 놀거리(게임 설명·첨부·댓글)와 벌칙 뽑기. 글은 비공개로 올릴 수 있다.
import { newId } from "./store.js";
import { seal } from "./secret.js";
import { peek, remember, forget, unlock, lockedCard, PRIVATE_FIELDS, checkPrivate } from "./vault.js";
import { attachment, filePicker, filesOf, removeFile, unlockFiles, upload, failed } from "./files.js";
import { withGuide, GUIDES } from "./guides.js";
import { commentList, removeComments } from "./social.js";
import { bunting, dress, ruleBlocks } from "./party.js";
import { confetti, buzz, random } from "./fx.js";
import { quiz, stopPlayer } from "./quiz.js";
import { $, h, state, byOrder, nameOf, requireMe, openForm, openStage, head, editButton, segmented, when, whoAmI } from "./ui.js";

let sub = "board";
let spinning = false;
let result = "";
let picking = false;
let picked = "";

/** 직접 올린 글 가운데 몇 번째로 올렸는지. */
const nth = (id) => state.data.games.filter((g) => g.authorId).sort((a, b) => (a.createdAt ?? a.order) - (b.createdAt ?? b.order)).findIndex((g) => g.id === id);

const commentCount = (id) => state.data.comments.filter((c) => c.postId === id).length;

async function uploadAll(files, options) {
  for (const file of files) await upload(file, options);
}

function postForm(post) {
  if (!requireMe()) return;
  const secret = post?.locked ? peek(post) : null;
  const value = secret?.value ?? (post ? withGuide(post) : {});
  const picker = filePicker();
  openForm({
    title: post ? "놀거리 수정" : "놀거리 올리기",
    saveLabel: post ? "저장" : "올리기",
    fields: [
      ...(post?.authorId ? [] : [{ key: "who", label: "", type: "node", node: whoAmI(), read: () => null }]),
      { key: "name", label: "게임 이름", value: value.name, required: true },
      { key: "rule", label: "하는 방법 (1. 2. 3. 으로 적으면 순서대로 꾸며져요)", type: "textarea", rows: 9, maxLength: 5000, value: value.rule },
      { key: "supplies", label: "준비물 (비워도 됨)", value: value.supplies },
      { key: "files", label: "파일 첨부 (하나에 10MB까지)", type: "node", node: picker.node, read: picker.read },
      ...PRIVATE_FIELDS(secret?.password, Boolean(post?.locked)),
    ],
    async onSave(v) {
      if (!v.name) return "게임 이름을 입력해 주세요.";
      const wrong = checkPrivate(v) ?? picker.problem(v.files);
      if (wrong) return wrong;
      const relock = post && (Boolean(post.locked) !== v.private || (v.private && v.password !== secret.password));
      if (relock && filesOf(post.id).length) return "첨부가 있는 글은 공개 설정과 암호를 바꿀 수 없어요. 첨부를 먼저 지워 주세요.";
      const id = post?.id ?? newId();
      const base = { id, order: post?.order ?? Date.now(), authorId: post?.authorId ?? state.me, createdAt: post?.createdAt ?? Date.now() };
      const content = { name: v.name, rule: v.rule, supplies: v.supplies };
      if (!v.private) await state.store.put("games", { ...base, ...content });
      else {
        const { key, sealed } = await seal(v.password, content);
        const item = { ...base, locked: true, sealed };
        remember(item, content, key, v.password);
        await state.store.put("games", item);
      }
      uploadAll(v.files, { postId: id, password: v.private ? v.password : "" }).catch(failed);
    },
    onDelete: post && (() => removePost(post).catch(failed)),
  });
}

async function removePost(post) {
  for (const file of filesOf(post.id)) await removeFile(file);
  await removeComments(post.id);
  await state.store.remove("games", post.id);
}

function addFiles(post, password) {
  if (!requireMe()) return;
  const picker = filePicker();
  openForm({
    title: "파일 첨부",
    saveLabel: "올리기",
    fields: [{ key: "files", label: "파일 (하나에 10MB까지)", type: "node", node: picker.node, read: picker.read }],
    async onSave(v) {
      if (!v.files.length) return "파일을 골라 주세요.";
      const wrong = picker.problem(v.files);
      if (wrong) return wrong;
      uploadAll(v.files, { postId: post.id, password }).catch(failed);
    },
  });
}

/** 카페 글처럼 내용과 첨부를 한 화면에 연다. */
function openPost(id) {
  const body = h("article", { className: "post" });
  // 닫으면 다시 잠근다.
  const stage = openStage("레크레이션", body, () => {
    const post = state.data.games.find((g) => g.id === id);
    if (!post?.locked) return;
    forget(post);
    filesOf(id).forEach((f) => f.locked && forget(f));
  });
  const tried = new Set();
  const draw = () => {
    const post = state.data.games.find((g) => g.id === id);
    const secret = post?.locked ? peek(post) : null;
    if (!post || (post.locked && !secret)) { stage.close(); return; }
    const value = secret ? secret.value : withGuide(post);
    const files = filesOf(id);
    // 다른 휴대폰에서 새로 붙인 비공개 첨부도 같은 암호로 푼다.
    const unopened = files.filter((f) => f.locked && !peek(f) && !tried.has(f.id));
    if (secret && unopened.length) {
      unopened.forEach((f) => tried.add(f.id));
      unlockFiles(id, secret.password).then(draw, failed);
    }
    body.replaceChildren(...[
      dress(h("header", { className: "post-cover" },
        h("h3", { className: "post-title" }, post.locked && "🔓 ", value.name),
        h("p", { className: "post-meta" }, h("span", {}, post.authorId ? nameOf(post.authorId) : "기본 안내"), post.createdAt && h("span", {}, when(post.createdAt)))), id, nth(id)),
      value.supplies && h("p", { className: "supplies" }, h("b", {}, "준비물"), ` ${value.supplies}`),
      ...(value.rule ? ruleBlocks(value.rule) : []),
      ...files.map(attachment),
      h("div", { className: "post-actions" },
        h("button", { type: "button", className: "btn ghost", onclick: () => addFiles(post, secret?.password ?? "") }, "파일 첨부"),
        h("button", { type: "button", className: "btn ghost", onclick: () => postForm(post) }, "수정"),
        post.locked && h("button", { type: "button", className: "btn ghost", onclick: () => stage.close() }, "다시 잠그기")),
      // 댓글은 암호화하지 않으므로 비공개 글에는 두지 않는다.
      !post.locked && h("section", { className: "post-comments" }, h("h3", {}, `댓글 ${commentCount(id)}`), commentList(id)),
    ].filter(Boolean));
  };
  draw();
  stage.refresh = () => {
    const focused = document.activeElement;
    draw();
    if (focused?.isConnected && focused.matches("input")) focused.focus({ preventScroll: true });
  };
}

function card(post) {
  // 비공개 글은 한 번 열었던 휴대폰에서도 제목을 보이지 않는다.
  const value = post.locked ? null : withGuide(post);
  const files = filesOf(post.id).length;
  const comments = commentCount(post.id);
  const open = () => {
    if (!post.locked) { openPost(post.id); return; }
    // 암호를 잊었을 때를 위해 올린 사람은 여기서 지울 수 있다.
    unlock(post, async (password) => { await unlockFiles(post.id, password); openPost(post.id); },
      post.authorId === state.me ? () => removePost(post).catch(failed) : undefined);
  };
  const el = h("button", { type: "button", className: post.id === picked ? "post-row chosen" : "post-row", onclick: open },
    h("b", {}, value ? value.name : "🔒 비밀 게임"),
    value?.supplies && h("span", { className: "sticker" }, value.supplies),
    h("small", {},
      h("span", { className: "go" }, value ? "방법 보기" : "암호 넣고 열기"),
      h("span", {}, post.authorId ? nameOf(post.authorId) : "기본 안내"),
      files ? h("span", {}, `📎 ${files}`) : null,
      comments ? h("span", {}, `💬 ${comments}`) : null));
  el.dataset.id = post.id;
  return dress(el, post.id, nth(post.id), !value);
}

/** 게임 상자를 차례로 비추다가 하나에서 멈춘다. */
function pickGame() {
  const count = $("view-rec").querySelectorAll(".post-row").length;
  if (picking || count < 2) return;
  picking = true;
  picked = "";
  const target = random(count);
  const steps = count * 4 + target;
  let i = 0;
  const step = () => {
    // 그사이 화면이 다시 그려질 수 있어 매번 새로 찾는다.
    const cards = [...$("view-rec").querySelectorAll(".post-row")];
    cards.forEach((c, k) => c.classList.toggle("lit", k === i % count));
    if (i++ < steps && cards.length) { buzz(12); setTimeout(step, 60 + 320 * (i / steps) ** 3); return; }
    picking = false;
    const win = cards[(i - 1) % count];
    if (!win) return;
    win.classList.remove("lit");
    win.classList.add("chosen");
    picked = win.dataset.id;
    win.scrollIntoView({ block: "center", behavior: "smooth" });
    buzz([80, 50, 160]);
    confetti(document.body);
  };
  step();
}

/** 게시판이 생기기 전에 올린 파일. */
function looseFiles() {
  const files = state.data.files.filter((f) => !f.postId);
  if (!files.length) return [];
  return [head("예전에 올린 파일"), ...files.map((f) =>
    f.locked && !peek(f) ? lockedCard(f, "파일", () => removeFile(f).catch(failed)) : h("div", { className: "card" }, attachment(f)))];
}

function board() {
  const isGuide = (g) => !g.authorId && GUIDES[g.id];
  const posts = [...state.data.games].sort((a, b) =>
    Boolean(isGuide(b)) - Boolean(isGuide(a)) || (isGuide(a) ? byOrder(a, b) : (b.createdAt ?? b.order) - (a.createdAt ?? a.order)));
  return [
    bunting(),
    h("div", { className: "rec-head" },
      h("h2", {}, "오늘 밤 뭐 하고 놀까?"),
      posts.length > 1 && h("button", { type: "button", className: "btn pick", onclick: pickGame }, "🎲 아무거나 골라 줘")),
    h("div", { className: "post-list" }, posts.map(card),
      posts.length ? null : h("p", { className: "empty" }, "하고 싶은 게임과 방법을 올려 주세요.")),
    h("button", { type: "button", className: "add-game", onclick: () => postForm() }, "+ 게임 올리기"),
    ...looseFiles(),
  ];
}

function penaltyForm(penalty) {
  openForm({
    title: penalty ? "벌칙 수정" : "벌칙 추가",
    fields: [{ key: "text", label: "벌칙", value: penalty?.text, maxLength: 40, required: true }],
    async onSave(v) {
      if (!v.text) return "벌칙을 입력해 주세요.";
      await state.store.put("penalties", { id: penalty?.id ?? newId(), order: penalty?.order ?? Date.now(), text: v.text });
    },
    onDelete: penalty && (() => state.store.remove("penalties", penalty.id)),
  });
}

/** 벌칙 이름이 빠르게 바뀌다가 점점 느려지며 하나에서 멈춘다. */
function spin() {
  const list = state.data.penalties.map((p) => p.text);
  if (spinning || !list.length) return;
  spinning = true;
  const pick = crypto.getRandomValues(new Uint32Array(1))[0] % list.length;
  const steps = list.length * 3 + pick;
  let i = 0;
  const step = () => {
    result = list[i % list.length];
    const el = $("slot");
    if (el) { el.textContent = result; el.classList.toggle("landed", i === steps); }
    if (i++ < steps) setTimeout(step, 50 + 300 * (i / steps) ** 3);
    else spinning = false;
  };
  step();
}

function penalties() {
  return [
    head("벌칙 뽑기", "+ 벌칙", () => penaltyForm()),
    h("div", { className: "card slot-card" },
      h("p", { className: "slot", id: "slot" }, result || "누가 걸릴까?"),
      h("button", { type: "button", className: "btn wide", onclick: spin }, "돌리기")),
    h("p", { className: "tip" }, "벌칙을 누르면 고칠 수 있어요."),
    h("div", { className: "people" }, [...state.data.penalties].sort(byOrder).map((p) =>
      h("button", { type: "button", className: "person", onclick: () => penaltyForm(p) }, p.text))),
  ];
}

export function renderRec() {
  // 정답을 치는 중에 다른 사람이 글을 올려도 입력칸을 놓치지 않게 한다.
  const typing = document.activeElement?.id === "quiz-answer";
  stopPlayer(sub);
  $("view-rec").replaceChildren(
    segmented([["board", "놀거리"], ["song", "노래"], ["emoji", "이모지"], ["scene", "장면"], ["face", "교수님"], ["penalty", "벌칙"]], sub, (key) => { sub = key; renderRec(); }),
    ...(sub === "board" ? board() : ["song", "emoji", "scene", "face"].includes(sub) ? quiz(sub, renderRec) : penalties()));
  if (typing) $("quiz-answer")?.focus({ preventScroll: true });
}
