// 레크레이션 게시판(글·첨부·댓글)과 벌칙 뽑기. 글은 비공개로 올릴 수 있다.
import { newId } from "./store.js";
import { seal } from "./secret.js";
import { peek, remember, forget, unlock, lockedCard, PRIVATE_FIELDS, checkPrivate } from "./vault.js";
import { attachment, filePicker, filesOf, removeFile, unlockFiles, upload, failed } from "./files.js";
import { withGuide, GUIDES } from "./guides.js";
import { commentList, removeComments } from "./social.js";
import { $, h, state, byOrder, nameOf, requireMe, openForm, openStage, head, editButton, segmented, when, whoAmI } from "./ui.js";

let sub = "board";
let spinning = false;
let result = "";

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
    title: post ? "글 수정" : "글쓰기",
    saveLabel: post ? "저장" : "올리기",
    fields: [
      ...(post?.authorId ? [] : [{ key: "who", label: "", type: "node", node: whoAmI(), read: () => null }]),
      { key: "name", label: "제목", value: value.name, required: true },
      { key: "rule", label: "내용 (하는 방법, 설명)", type: "textarea", rows: 9, maxLength: 5000, value: value.rule },
      { key: "supplies", label: "준비물 (비워도 됨)", value: value.supplies },
      { key: "files", label: "파일 첨부 (하나에 10MB까지)", type: "node", node: picker.node, read: picker.read },
      ...PRIVATE_FIELDS(secret?.password, Boolean(post?.locked)),
    ],
    async onSave(v) {
      if (!v.name) return "제목을 입력해 주세요.";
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
  const stage = openStage("레크레이션", body);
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
      h("h3", { className: "post-title" }, post.locked && "🔓 ", value.name),
      h("p", { className: "post-meta" }, h("span", {}, post.authorId ? nameOf(post.authorId) : "기본 안내"), post.createdAt && h("span", {}, when(post.createdAt))),
      value.supplies && h("p", { className: "supplies" }, h("b", {}, "준비물"), ` ${value.supplies}`),
      value.rule && h("div", { className: "post-body" }, value.rule),
      ...files.map(attachment),
      h("div", { className: "post-actions" },
        h("button", { type: "button", className: "btn ghost", onclick: () => addFiles(post, secret?.password ?? "") }, "파일 첨부"),
        h("button", { type: "button", className: "btn ghost", onclick: () => postForm(post) }, "수정"),
        post.locked && h("button", { type: "button", className: "btn ghost", onclick: () => { forget(post); stage.close(); renderRec(); } }, "다시 잠그기")),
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

function row(post) {
  const secret = post.locked ? peek(post) : null;
  const value = post.locked ? secret?.value : withGuide(post);
  const files = filesOf(post.id).length;
  const comments = commentCount(post.id);
  const open = () => {
    if (!post.locked || secret) { openPost(post.id); return; }
    unlock(post, async (password) => { await unlockFiles(post.id, password); openPost(post.id); });
  };
  return h("button", { type: "button", className: "post-row", onclick: open },
    h("b", {}, !post.authorId && GUIDES[post.id] && h("span", { className: "badge" }, "설명"),
      value ? `${post.locked ? "🔓 " : ""}${value.name}` : "🔒 비공개 글"),
    h("small", {},
      h("span", {}, post.authorId ? nameOf(post.authorId) : "기본 안내"),
      post.createdAt && h("span", {}, when(post.createdAt)),
      files ? h("span", {}, `📎 ${files}`) : null,
      comments ? h("span", {}, `💬 ${comments}`) : null));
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
    head("게시판", "+ 글쓰기", () => postForm()),
    h("div", { className: "post-list" }, posts.map(row),
      posts.length ? null : h("p", { className: "empty" }, "하고 싶은 게임과 방법을 올려 주세요.")),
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
    h("div", { className: "card" },
      h("p", { className: "slot", id: "slot" }, result || "누가 걸릴까?"),
      h("button", { type: "button", className: "btn wide", onclick: spin }, "돌리기")),
    h("p", { className: "tip" }, "벌칙을 누르면 고칠 수 있어요."),
    h("div", { className: "people" }, [...state.data.penalties].sort(byOrder).map((p) =>
      h("button", { type: "button", className: "person", onclick: () => penaltyForm(p) }, p.text))),
  ];
}

export function renderRec() {
  $("view-rec").replaceChildren(
    segmented([["board", "게시판"], ["penalty", "벌칙 뽑기"]], sub, (key) => { sub = key; renderRec(); }),
    ...(sub === "board" ? board() : penalties()));
}
