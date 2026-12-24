// 처음 여행방을 만들 때 한 번만 들어가는 기본 내용. 이후 수정은 사이트에서 한다.
// 사람 이름 등 개인정보는 여기에 적지 않는다(공개 저장소).

export const TRIP_DATE = "2026-12-26";

export const SEED = {
  // 만나는 곳·숙소·시간은 공개 저장소에 남기지 않는다. 여행방 안에서 입력한다.
  plans: [],
  places: [],
  polls: [
    { id: "seed-menu", order: 1, question: "저녁에 뭐 더 먹을까?", options: ["고기 바비큐", "매운탕·해물탕", "치킨·피자 배달", "라면·안주 정도면 충분"], votes: {} },
  ],
  games: [
    { id: "seed-halli", order: 1, name: "할리갈리", rule: "", supplies: "보드게임 (미리 사 가기)" },
    { id: "seed-marble", order: 2, name: "주루마블", rule: "판에 빈칸 몇 개를 남겨 두고 다 같이 채우기", supplies: "종이, 펜, 벌칙" },
  ],
  penalties: ["노래 한 소절", "성대모사 하기", "삼행시 짓기", "설거지 당번", "상 차리기"]
    .map((text, i) => ({ id: `seed-penalty-${i}`, order: i, text })),
};
