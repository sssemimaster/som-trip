// 꾹 눌러 끌어서 순서를 바꾼다. 끄는 동안 원래 카드는 놓일 자리를 보여 주고, 복사본이 손가락을 따라다닌다.
const HOLD = 380; // 이만큼 누르고 있으면 끌기 시작
const SLOP = 10; // 그 전에 이만큼 움직이면 화면을 넘기려는 것으로 본다

let active = false;
export const dragging = () => active;

/** lists() 는 놓을 수 있는 목록들, drop(card, moved) 는 손을 뗀 뒤에 부른다. */
export function holdToDrag(card, lists, drop) {
  // 끄는 동안에는 화면이 같이 넘어가지 않게 한다.
  card.addEventListener("touchmove", (e) => { if (active) e.preventDefault(); }, { passive: false });
  card.addEventListener("contextmenu", (e) => e.preventDefault());
  card.addEventListener("pointerdown", (down) => {
    if (active || !down.isPrimary || down.button !== 0 || down.target.closest("button, a, input")) return;
    let x = down.clientX, y = down.clientY;
    let ghost = null, offset = 0, frame = 0, home = null, liftedAt = 0;
    const timer = setTimeout(lift, HOLD);

    function lift() {
      if (!card.isConnected) { finish(); return; }
      active = true;
      home = [card.parentElement, card.nextElementSibling];
      const box = card.getBoundingClientRect();
      offset = y - box.top;
      liftedAt = y;
      ghost = card.cloneNode(true);
      ghost.classList.add("drag-ghost");
      ghost.style.cssText = `left:${box.left}px;width:${box.width}px;top:${box.top}px`;
      document.body.append(ghost);
      card.classList.add("moving");
      navigator.vibrate?.(30);
      follow();
    }
    // 끝 쪽으로 끌고 가면 저절로 넘긴다. 끝에 있는 카드를 누르기만 해서는 넘어가지 않는다.
    function follow() {
      if (y < 90 && y < liftedAt - 20) scrollBy(0, -9);
      else if (y > innerHeight - 130 && y > liftedAt + 20) scrollBy(0, 9);
      ghost.style.top = `${y - offset}px`;
      place();
      frame = requestAnimationFrame(follow);
    }
    function place() {
      const all = lists();
      const list = all.filter((l) => l.getBoundingClientRect().top <= y).at(-1) ?? all[0];
      if (!list) return;
      const next = [...list.querySelectorAll(":scope > [data-id]")].filter((c) => c !== card)
        .find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; }) ?? null;
      if (card.parentElement !== list || card.nextElementSibling !== next) list.insertBefore(card, next);
    }
    function move(e) {
      if (e.pointerId !== down.pointerId) return;
      x = e.clientX; y = e.clientY;
      if (!active && Math.hypot(x - down.clientX, y - down.clientY) > SLOP) finish();
    }
    function finish(e) {
      if (e && e.pointerId !== down.pointerId) return;
      clearTimeout(timer);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", finish);
      removeEventListener("pointercancel", finish);
      if (!ghost) return;
      cancelAnimationFrame(frame);
      ghost.remove();
      card.classList.remove("moving");
      active = false;
      // 끌기가 끊긴 경우에는 옮기지 않는다.
      const moved = e?.type === "pointerup" && (card.parentElement !== home[0] || card.nextElementSibling !== home[1]);
      drop(card, moved);
    }
    addEventListener("pointermove", move);
    addEventListener("pointerup", finish);
    addEventListener("pointercancel", finish);
  });
}
