// 주루마블. 칸 내용은 팀이 함께 채우고, 게임은 휴대폰 한 대로 돌려 가며 한다.
import { h, state, openStage, openForm, toast } from "./ui.js";
import { peoplePicker } from "./people.js";

export const DEFAULT_TILES = [
  "출발", "노래 한 소절", "", "왼쪽 사람과 건배", "성대모사", "",
  "다 같이 한 잔", "삼행시 짓기", "", "면제권 획득",
  "방어 한 점 먹여 주기", "", "369 게임", "오른쪽 사람 칭찬", "", "벌칙 뽑기",
  "새해 목표 말하기", "", "뒤로 3칸", "올해 제일 웃긴 일",
];
const PAWNS = ["🐟", "🦀", "🐙", "🐚", "🦐", "⭐"];
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]; // 3×3 눈 위치
let game = null; // 창을 닫아도 판이 유지된다.

const tileText = (i) => state.data.tiles.find((t) => t.id === `t${i}`)?.text ?? DEFAULT_TILES[i];

/** 6×6 둘레를 시계 방향으로 도는 칸의 자리. */
export function cell(i) {
  if (i <= 5) return [1, i + 1];
  if (i <= 9) return [i - 4, 6];
  if (i <= 15) return [6, 16 - i];
  return [21 - i, 1];
}

const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function editTile(i) {
  if (i === 0) return;
  openForm({
    title: `${i}번 칸 채우기`,
    fields: [{ key: "text", label: "칸에 적을 내용 (비우면 빈칸)", value: tileText(i), maxLength: 16 }],
    async onSave({ text }) { await state.store.put("tiles", { id: `t${i}`, text }); },
  });
}

export function openMarble() {
  const body = h("div", { className: "marble" });
  let closed = false;
  const stage = openStage("주루마블", body, () => { closed = true; });

  const setup = () => {
    stage.refresh = null;
    body.replaceChildren(
      h("p", { className: "stage-help" }, "주사위를 굴려 도착한 칸을 따라 해요. 칸을 누르면 내용을 바꿀 수 있고, 빈칸은 다 같이 채워요. 술 대신 음료로 해도 됩니다."),
      peoplePicker({ min: 2, max: 6, button: "새 판 시작", onDone: (names) => {
        game = { players: names.map((name, i) => ({ name, at: 0, pawn: PAWNS[i] })), turn: 0, die: 1, note: "주사위를 굴려 시작하세요", busy: false };
        play();
      } }));
  };

  function play() {
    const draw = () => {
      if (closed) return;
      const current = game.players[game.turn];
      const board = h("div", { className: "board" }, DEFAULT_TILES.map((_, i) => {
        const text = tileText(i);
        const here = game.players.filter((p) => p.at === i);
        const tile = h("button", { type: "button", className: `tile${text ? "" : " blank"}${i === 0 ? " start" : ""}${here.length ? " here" : ""}`, onclick: () => editTile(i) },
          h("span", {}, text || "빈칸"),
          here.length ? h("em", {}, here.map((p) => p.pawn).join("")) : null);
        [tile.style.gridRow, tile.style.gridColumn] = cell(i);
        return tile;
      }),
      h("div", { className: "board-center" },
        h("div", { className: "die", role: "img", ariaLabel: `주사위 ${game.die}` },
          Array.from({ length: 9 }, (_, i) => h("i", { className: PIPS[game.die - 1].includes(i) ? "on" : "" }))),
        h("p", { className: "mission", role: "status" }, game.note),
        h("button", { type: "button", className: "btn", disabled: game.busy, onclick: roll }, `${current.pawn} ${current.name} 굴리기`)));
      body.replaceChildren(board,
        h("ul", { className: "standing" }, game.players.map((p, i) => h("li", { className: i === game.turn ? "on" : "" }, `${p.pawn} ${p.name}`))),
        h("button", { type: "button", className: "btn ghost wide", onclick: setup }, "처음부터"));
    };

    async function roll() {
      if (game.busy) return;
      game.busy = true;
      const p = game.players[game.turn];
      let value = 1;
      for (let k = 0; k < 8; k++) { value = random(6) + 1; game.die = value; draw(); await wait(60 + k * 12); }
      let lapped = false;
      for (let k = 0; k < value; k++) {
        p.at = (p.at + 1) % DEFAULT_TILES.length;
        if (p.at === 0) lapped = true;
        draw();
        await wait(170);
      }
      let text = tileText(p.at);
      if (text === "뒤로 3칸") {
        game.note = `${p.name}, 뒤로 3칸!`;
        draw();
        await wait(700);
        p.at = (p.at + DEFAULT_TILES.length - 3) % DEFAULT_TILES.length;
        text = tileText(p.at);
      }
      if (text === "벌칙 뽑기") {
        const list = state.data.penalties;
        text = list.length ? `벌칙: ${list[random(list.length)].text}` : "벌칙을 하나 정해 주세요";
      }
      game.note = `${p.name}: ${text || "빈칸! 모두가 정해 주세요"}${lapped ? " (한 바퀴, 지목권 획득)" : ""}`;
      game.turn = (game.turn + 1) % game.players.length;
      game.busy = false;
      draw();
    }

    stage.refresh = () => { if (!game.busy) draw(); };
    draw();
  }

  if (game) { game.busy = false; play(); } else setup();
}
