// 정산 계산. 금액은 모두 원 단위 정수.

/** 한 지출을 참여자에게 나눈다. 나머지 1원 단위는 앞사람부터 1원씩 더 부담. */
export function splitShares(amount, participants) {
  const n = participants.length;
  const base = Math.floor(amount / n);
  const rest = amount - base * n;
  return participants.map((id, i) => [id, base + (i < rest ? 1 : 0)]);
}

/** 사람별 (낸 돈 - 부담할 돈). 양수는 받을 사람, 음수는 보낼 사람. */
export function balances(expenses) {
  const result = {};
  for (const e of expenses) {
    if (!e.participants?.length || !(e.amount > 0)) continue;
    result[e.payer] = (result[e.payer] || 0) + e.amount;
    for (const [id, share] of splitShares(e.amount, e.participants)) {
      result[id] = (result[id] || 0) - share;
    }
  }
  return result;
}

/** 송금 횟수가 적게 나오도록 가장 큰 금액부터 짝지운다. */
export function transfers(expenses) {
  const entries = Object.entries(balances(expenses));
  const plus = entries.filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const minus = entries.filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const result = [];
  while (plus.length && minus.length) {
    plus.sort((a, b) => b.v - a.v);
    minus.sort((a, b) => b.v - a.v);
    const amount = Math.min(plus[0].v, minus[0].v);
    result.push({ from: minus[0].id, to: plus[0].id, amount });
    plus[0].v -= amount;
    minus[0].v -= amount;
    if (!plus[0].v) plus.shift();
    if (!minus[0].v) minus.shift();
  }
  return result;
}
