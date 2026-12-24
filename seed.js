// 처음 여행방을 만들 때 한 번만 들어가는 기본 내용. 이후 수정은 사이트에서 한다.
// 사람 이름 등 개인정보는 여기에 적지 않는다(공개 저장소).

export const TRIP_DATE = "2026-12-26";

export const SEED = {
  plans: [
    { id: "seed-meet", day: "2026-12-26", time: "14:00", order: 840, title: "강남구청에서 만나기", memo: "정확한 만남 위치(청사 앞 · 역 출구) 정하기" },
    { id: "seed-mart", day: "2026-12-26", time: "", order: 841, title: "이마트 장보기", memo: "놀거리·필요한 물건 함께 사기" },
    { id: "seed-market", day: "2026-12-26", time: "", order: 842, title: "노량진 수산시장에서 방어회 사기", memo: "아이스박스·아이스팩 확인" },
    { id: "seed-arrive", day: "2026-12-26", time: "", order: 843, title: "대부도로 이동 · 숙소 입성", memo: "노을과바다펜션(영흥도) · 체크인 15:00부터" },
    { id: "seed-play", day: "2026-12-26", time: "", order: 844, title: "방어회 먹고 숙소 컨텐츠", memo: "" },
    { id: "seed-out", day: "2026-12-27", time: "11:00", order: 660, title: "체크아웃", memo: "" },
  ],
  places: [
    { id: "seed-office", order: 1, category: "모임", name: "강남구청", address: "서울 강남구 학동로 426", memo: "14:00 집합" },
    { id: "seed-emart", order: 2, category: "장보기", name: "이마트", address: "", memo: "어느 지점에 들를지 정하기" },
    { id: "seed-fish", order: 2.5, category: "장보기", name: "노량진수산시장", address: "서울 동작구 노들로 674", memo: "" },
    { id: "seed-pension", order: 3, category: "숙소", name: "노을과바다펜션 (영흥도)", address: "인천 옹진군 영흥면 영흥북로343번길 44-16", phone: "032-885-1141", memo: "체크인 15:00 · 체크아웃 11:00\n바비큐 이용 방법·요금은 전화로 확인" },
  ],
  polls: [
    { id: "seed-menu", order: 1, question: "방어회 말고 저녁에 뭐 더 먹을까?", options: ["고기 바비큐", "매운탕·해물탕", "치킨·피자 배달", "라면·안주 정도면 충분"], votes: {} },
  ],
  games: [
    { id: "seed-halli", order: 1, name: "할리갈리", rule: "", supplies: "보드게임 (이마트에서 구매)" },
    { id: "seed-marble", order: 2, name: "주루마블", rule: "판에 빈칸 몇 개를 남겨 두고 다 같이 채우기", supplies: "종이, 펜, 벌칙" },
  ],
  penalties: ["노래 한 소절", "성대모사 하기", "삼행시 짓기", "설거지 당번", "상 차리기"]
    .map((text, i) => ({ id: `seed-penalty-${i}`, order: i, text })),
};
