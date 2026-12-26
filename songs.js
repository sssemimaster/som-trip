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
  song("izi", "명곡 · 밴드", "응급실", "izi"),
  song("cherry", "명곡 · 밴드", "낭만 고양이", "체리필터"),
  song("leessang", "명곡 · 힙합", "내가 웃는게 아니야", "리쌍"),
  song("bewhy", "명곡 · 힙합", "Day Day", "비와이 (Feat. 박재범)", "데이 데이"),
  song("hanroro", "요즘 · 밴드", "사랑하게 될 거야", "한로로"),
  song("akmu", "최신", "소문의 낙원", "AKMU"),
  song("ioi", "최신", "갑자기", "아이오아이"),
  song("hwasa", "최신", "Good Goodbye", "화사", "굿 굿바이"),
  song("bts", "최신", "SWIM", "BTS", "스윔"),
  song("ive", "최신", "BANG BANG", "IVE", "뱅뱅"),
];

// 사이트 안에서 틀 유튜브 영상. 가수·기획사·방송사 채널 것을 골랐다.
const VIDEO = {
  buzz: "B52BXG5-NhM", yb: "LI5jrbYZeOo", epik: "lII_tfnxdFs", duo: "CqBAVQOkui0",
  jannabi: "GpQ222I1ULc", day6: "-9fC6oDFl5k", zico: "UdyjeUwPz_E", vvs: "mZInUHwmzN8",
  woodz: "tiKFuzpX-NA", qwer: "ImuWa3SJulY", silica: "U31mUH2DnWk", changmo: "lOrU0MH0bMk",
  youngji: "11iZcYbq_is", cortis: "U6BDbXIah-Y", kunst: "12s3TIigzeI", bigbang: "IQI2qaqHFlg",
  izi: "r283MESB8HM", cherry: "yXRR4prUlEM", leessang: "kQQmD9iAQl8", bewhy: "AMWOLv4Y_0Y",
  hanroro: "E06jd-aRPLk", akmu: "D54StAZFUrc", ioi: "Jxgbfc89hNI", hwasa: "Qe8fa4b5xNU",
  bts: "b4iVv91Z6lY", ive: "9qkpcLK422o",
};
for (const s of SONGS) s.video = VIDEO[s.id];
