// 노래 맞추기 곡 목록. 음원·가사는 두지 않고 곡 이름만 적는다. accept 는 정답으로 받아 주는 다른 표기.
const song = (id, kind, title, artist, ...accept) => ({ id, kind, title, artist, accept: [title, ...accept] });

export const SONGS = [
  song("buzz", "명곡 · 밴드", "겁쟁이", "버즈"),
  song("yb", "명곡 · 밴드", "나는 나비", "YB", "나비"),
  song("epik", "명곡 · 힙합", "Fly", "에픽하이", "플라이"),
  song("duo", "명곡 · 힙합", "죽일 놈", "다이나믹 듀오", "죽일놈(Guilty)", "Guilty"),
  song("jannabi", "명곡 · 밴드", "주저하는 연인들을 위해", "잔나비", "주저하는 연인들을 위해 저녁이 내리고"),
  song("day6", "명곡 · 밴드", "한 페이지가 될 수 있게", "DAY6", "한페이지가될수있게", "Time of Our Life"),
  song("zico", "명곡 · 힙합", "아무노래", "지코", "Any Song"),
  song("vvs", "명곡 · 힙합", "VVS", "미란이·먼치맨·쿤디판다·머쉬베놈", "브이브이에스"),
  song("woodz", "요즘 · 밴드 사운드", "Drowning", "WOODZ", "드라우닝"),
  song("qwer", "요즘 · 밴드", "고민중독", "QWER", "고민 중독"),
  song("silica", "요즘 · 밴드", "NO PAIN", "실리카겔", "노페인", "노 페인"),
  song("changmo", "요즘 · 힙합", "METEOR", "창모", "메테오"),
  song("youngji", "요즘 · 힙합", "Small girl", "이영지", "스몰걸", "스몰 걸"),
  song("cortis", "최신 · 힙합", "REDRED", "코르티스", "레드레드"),
  song("kunst", "최신 · 힙합", "Love is Blind", "코드 쿤스트 (Feat. 정국)", "러브 이즈 블라인드"),
  song("bigbang", "최신", "기립", "BIGBANG", "GiiiRIP", "기립 (GiiiRIP)"),
];
