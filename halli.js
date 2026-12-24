// 과일 종치기(할리갈리 방식). 휴대폰 한 대를 가운데 두고 함께 한다.
import { h, openStage } from "./ui.js";
import { peoplePicker } from "./people.js";

export const FRUITS = ["🍓", "🍌", "🍋", "🍇"];
const COUNTS = [[1, 5], [2, 3], [3, 3], [4, 2], [5, 1]]; // [과일 수, 장 수]

export function makeDeck(random = Math.random) {
  const deck = [];
  for (const fruit of FRUITS) for (const [n, copies] of COUNTS) for (let i = 0; i < copies; i++) deck.push({ fruit, n });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function deal(names, deck = makeDeck()) {
  const players = names.map((name) => ({ name, deck: [], pile: [] }));
  deck.forEach((card, i) => players[i % players.length].deck.push(card));
  return { players, turn: 0 };
}

const cards = (p) => p.deck.length + p.pile.length;

/** 차례는 뒤집을 카드가 있는 사람에게 간다. */
function settleTurn(game, from) {
  const n = game.players.length;
  for (let step = 0; step < n; step++) {
    const i = (from + step) % n;
    if (game.players[i].deck.length) { game.turn = i; return; }
  }
}

export function flip(game) {
  const p = game.players[game.turn];
  if (!p.deck.length) return;
  p.pile.push(p.deck.shift());
  settleTurn(game, game.turn + 1);
}

/** 펼친 맨 위 카드들 가운데 어떤 과일이 정확히 5개인가. */
export function isFive(game) {
  const sum = {};
  for (const p of game.players) {
    const top = p.pile.at(-1);
    if (top) sum[top.fruit] = (sum[top.fruit] || 0) + top.n;
  }
  return Object.values(sum).includes(5);
}

export function ring(game, i) {
  const ringer = game.players[i];
  const right = isFive(game);
  if (right) {
    for (const p of game.players) ringer.deck.push(...p.pile.splice(0));
  } else {
    for (const p of game.players) {
      if (p !== ringer && cards(p) && ringer.deck.length) p.deck.push(ringer.deck.shift());
    }
  }
  if (!game.players[game.turn].deck.length) settleTurn(game, game.turn);
  return right;
}

export function winner(game) {
  const alive = game.players.filter(cards);
  if (alive.length === 1) return alive[0];
  if (game.players.every((p) => !p.deck.length)) return [...game.players].sort((a, b) => cards(b) - cards(a))[0];
  return null;
}

// ---------- 화면 ----------

function cardFace(card) {
  if (!card) return h("div", { className: "fcard empty-card" }, "");
  return h("div", { className: `fcard n${card.n}`, ariaLabel: `${card.fruit} ${card.n}개` },
    Array.from({ length: card.n }, () => h("span", {}, card.fruit)));
}

export function openHalli() {
  const body = h("div", { className: "halli" });
  openStage("할리갈리", body);

  const setup = () => body.replaceChildren(
    h("p", { className: "stage-help" }, "같은 과일이 합쳐서 정확히 5개면 내 종을 누르세요. 맞으면 펼친 카드를 모두 가져가고, 틀리면 다른 사람에게 한 장씩 줍니다."),
    peoplePicker({ min: 2, max: 4, button: "시작", onDone: (names) => play(deal(names)) }));

  function play(game, message = "") {
    let locked = false;
    const draw = (note) => {
      const done = winner(game);
      const zones = game.players.map((p, i) => {
        // 위쪽에 앉은 사람 자리는 뒤집어 보여 준다.
        const flipped = game.players.length === 2 ? i === 0 : i < 2;
        const myTurn = game.turn === i && p.deck.length > 0;
        return h("div", { className: `zone${flipped ? " flipped" : ""}${myTurn ? " turn" : ""}` },
          h("p", {}, h("b", {}, p.name), ` 남은 카드 ${p.deck.length}`),
          cardFace(p.pile.at(-1)),
          h("div", { className: "zone-buttons" },
            h("button", { type: "button", className: "flip", disabled: !myTurn || Boolean(done), onclick: () => { flip(game); draw(""); } }, "뒤집기"),
            h("button", {
              type: "button", className: "bell", ariaLabel: `${p.name} 종`, disabled: Boolean(done) || !cards(p),
              onpointerdown: () => {
                if (locked) return;
                locked = true;
                setTimeout(() => { locked = false; }, 700);
                const right = ring(game, i);
                navigator.vibrate?.(right ? [60, 40, 60] : 200);
                draw(right ? `${p.name} 정답! 카드를 가져갔어요` : `${p.name} 땡! 한 장씩 나눠 줬어요`);
              },
            }, "🔔")));
      });
      body.replaceChildren(
        h("div", { className: `table p${game.players.length}` }, zones),
        h("p", { className: "call", role: "status" }, done ? `${done.name} 승리` : note || `${game.players[game.turn].name} 차례`));
      if (done) body.append(h("button", { type: "button", className: "btn wide", onclick: setup }, "한 판 더"));
    };
    draw(message);
  }
  setup();
}
