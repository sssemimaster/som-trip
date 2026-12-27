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

/**
 * 실제로 돈을 낸 사람에게 보내는 송금 목록.
 * 두 사람이 서로 줄 돈이 있으면 그 둘 사이만 상계하고, 제3자에게는 넘기지 않는다.
 */
export function transfers(expenses) {
  const owed = new Map(); // "보내는 사람\n받는 사람" -> 금액
  for (const e of expenses) {
    if (!e.participants?.length || !(e.amount > 0)) continue;
    for (const [id, share] of splitShares(e.amount, e.participants)) {
      if (id === e.payer || !share) continue;
      const key = `${id}\n${e.payer}`;
      const back = `${e.payer}\n${id}`;
      owed.set(key, (owed.get(key) || 0) + share);
      const both = Math.min(owed.get(key), owed.get(back) || 0);
      if (both) {
        owed.set(key, owed.get(key) - both);
        owed.set(back, owed.get(back) - both);
      }
    }
  }
  return [...owed].filter(([, amount]) => amount > 0).map(([key, amount]) => {
    const [from, to] = key.split("\n");
    return { from, to, amount };
  });
}
