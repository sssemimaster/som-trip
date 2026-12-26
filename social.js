// 팀원 의견 공유: 게시판(댓글·반응)과 투표.
import { newId } from "./store.js";
import { seal } from "./secret.js";
import { peek, remember, forget, lockedCard, PRIVATE_FIELDS, checkPrivate } from "./vault.js";
import { $, h, state, byOrder, member, nameOf, requireMe, openForm, head, editButton, segmented, toast, when, whoAmI } from "./ui.js";

let sub = "board";
const EMOJIS = ["👍", "❤️", "😂"];
const commentForms = new Map(); // 다시 그려도 쓰던 댓글이 남도록 입력창을 보관한다.

const composer = (() => {
  const input = h("textarea", { rows: 2, maxLength: 500, placeholder: "하고 싶은 말, 아이디어, 건의 무엇이든", ariaLabel: "새 글" });
  const who = h("div", {});
  const form = h("form", { className: "card composer" }, who, input,
    h("div", { className: "composer-actions" },
      h("button", { type: "button", className: "edit", onclick: () => privatePost(input) }, "🔒 비공개로 올리기"),
      h("button", { type: "submit", className: "btn" }, "올리기")));
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || !requireMe()) return;
    state.store.put("posts", { id: newId(), authorId: state.me, text, createdAt: Date.now(), reactions: {} });
    input.value = "";
  };
  form.refreshName = () => who.replaceChildren(whoAmI());
  return form;
})();

function privatePost(draft) {
  if (!requireMe()) return;
  openForm({
    title: "비공개 글",
    saveLabel: "올리기",
    fields: [
      { key: "text", label: "내용", type: "textarea", value: draft.value },
      ...PRIVATE_FIELDS("", true),
    ],
    async onSave(v) {
      if (!v.text) return "내용을 입력해 주세요.";
      const wrong = checkPrivate(v);
      if (wrong) return wrong;
      const base = { id: newId(), authorId: state.me, createdAt: Date.now(), reactions: {} };
      if (!v.private) await state.store.put("posts", { ...base, text: v.text });
      else {
        const { key, sealed } = await seal(v.password, { text: v.text });
        const item = { ...base, locked: true, sealed };
        remember(item, { text: v.text }, key, v.password);
        await state.store.put("posts", item);
      }
      draft.value = "";
    },
  });
}

function commentForm(postId) {
  if (!commentForms.has(postId)) {
    const input = h("input", { type: "text", maxLength: 200, placeholder: "댓글 달기", ariaLabel: "댓글" });
    const form = h("form", { className: "comment-form" }, input, h("button", { type: "submit", className: "btn ghost" }, "등록"));
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || !requireMe()) return;
      state.store.put("comments", { id: newId(), postId, authorId: state.me, text, createdAt: Date.now() });
      input.value = "";
    };
    commentForms.set(postId, form);
  }
  return commentForms.get(postId);
}

export async function removeComments(postId) {
  for (const c of state.data.comments.filter((x) => x.postId === postId)) await state.store.remove("comments", c.id);
}

export function commentList(postId) {
  const comments = state.data.comments.filter((c) => c.postId === postId).sort((a, b) => a.createdAt - b.createdAt);
  return [
    ...comments.map((c) => h("p", { className: "comment" }, h("b", {}, nameOf(c.authorId)), ` ${c.text}`,
      c.authorId === state.me && h("button", { type: "button", className: "edit", ariaLabel: "댓글 삭제", onclick: () => state.store.remove("comments", c.id) }, "✕"))),
    commentForm(postId),
  ];
}

async function removePost(post) {
  if (!confirm("이 글을 지울까요?")) return;
  await removeComments(post.id);
  await state.store.remove("posts", post.id);
}

function editPost(post) {
  const secret = post.locked ? peek(post) : null;
  openForm({
    title: "글 수정",
    fields: [{ key: "text", label: "내용", type: "textarea", rows: 5, value: secret ? secret.value.text : post.text }],
    async onSave(v) {
      if (!v.text) return "내용을 입력해 주세요.";
      // 쓰는 동안 달린 반응이 지워지지 않게 최신 글에 덮어쓴다.
      const latest = state.data.posts.find((p) => p.id === post.id);
      if (!latest) return "지워진 글이에요.";
      if (!secret) await state.store.put("posts", { ...latest, text: v.text });
      else {
        const { key, sealed } = await seal(secret.password, { text: v.text });
        const item = { ...latest, sealed };
        remember(item, { text: v.text }, key, secret.password);
        await state.store.put("posts", item);
      }
    },
  });
}

/** 내가 쓴 글의 수정·삭제 버튼. */
const ownButtons = (post) => post.authorId === state.me && [
  editButton(() => editPost(post)),
  h("button", { type: "button", className: "edit", onclick: () => removePost(post) }, "삭제"),
];

function board() {
  const posts = [...state.data.posts].sort((a, b) => b.createdAt - a.createdAt);
  return [
    head("게시판"),
    (composer.refreshName(), composer),
    ...posts.map((post) => {
      if (post.locked) {
        const secret = peek(post);
        if (!secret) return lockedCard(post, "글", () => state.store.remove("posts", post.id));
        // 댓글·반응은 잠기지 않으므로 비공개 글에는 두지 않는다.
        return h("article", { className: "card" },
          h("div", { className: "row" },
            h("p", { className: "title grow" }, `🔓 ${nameOf(post.authorId)}`, h("span", { className: "stamp" }, when(post.createdAt))),
            ownButtons(post)),
          h("p", { className: "body" }, secret.value.text),
          h("button", { type: "button", className: "ready-btn", onclick: () => { forget(post); renderSocial(); } }, "다시 잠그기"));
      }
      return h("article", { className: "card" },
        h("div", { className: "row" },
          h("p", { className: "title grow" }, nameOf(post.authorId), h("span", { className: "stamp" }, when(post.createdAt))),
          ownButtons(post)),
        h("p", { className: "body" }, post.text),
        h("div", { className: "reactions" }, EMOJIS.map((emoji, i) => {
          // 반응은 (사람, 종류)마다 따로 저장해 동시에 눌러도 서로 덮어쓰지 않는다.
          const prefix = `r${i}_`;
          const count = Object.keys(post.reactions || {}).filter((k) => k.startsWith(prefix)).length;
          const mine = Boolean(post.reactions?.[prefix + state.me]);
          return h("button", {
            type: "button", ariaPressed: String(mine),
            onclick: () => requireMe() && state.store.setKey("posts", post.id, "reactions", prefix + state.me, mine ? null : true),
          }, `${emoji} ${count || ""}`);
        })),
        commentList(post.id));
    }),
    ...(posts.length ? [] : [h("p", { className: "empty" }, "첫 글을 남겨 보세요.")]),
  ];
}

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
      await state.store.put("polls", { id: poll?.id ?? newId(), order: poll?.order ?? Date.now(), question: v.question, options, votes });
    },
    onDelete: poll && (() => state.store.remove("polls", poll.id)),
  });
}

function polls() {
  return [
    head("투표", "+ 투표", () => pollForm()),
    ...[...state.data.polls].sort(byOrder).map((poll) => {
      const votes = Object.entries(poll.votes || {}).filter(([id]) => member(id));
      return h("article", { className: "card" },
        h("div", { className: "row" }, h("p", { className: "title grow" }, poll.question), editButton(() => pollForm(poll))),
        poll.options.map((option) => {
          const voters = votes.filter(([, o]) => o === option).map(([id]) => nameOf(id));
          const mine = poll.votes?.[state.me] === option;
          const bar = h("i");
          bar.style.width = votes.length ? `${(voters.length / votes.length) * 100}%` : "0";
          return h("button", {
            type: "button", className: mine ? "option mine" : "option", ariaPressed: String(mine),
            onclick: () => requireMe() && state.store.setKey("polls", poll.id, "votes", state.me, mine ? null : option),
          }, bar, h("span", {}, h("b", {}, mine ? `✓ ${option}` : option), h("b", {}, `${voters.length}`)),
            voters.length ? h("small", { className: "voters" }, voters.join(", ")) : null);
        }));
    }),
  ];
}

export function renderSocial() {
  const focused = document.activeElement;
  $("view-talk").replaceChildren(
    segmented([["board", "게시판"], ["poll", "투표"]], sub, (key) => { sub = key; renderSocial(); }),
    ...(sub === "board" ? board() : polls()));
  // 다시 그리면서 입력창이 옮겨지면 커서를 돌려준다.
  if (focused?.isConnected && focused.matches("input, textarea")) focused.focus({ preventScroll: true });
}
