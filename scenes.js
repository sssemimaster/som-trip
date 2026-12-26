// 장면 맞추기 목록. 영상은 저장하지 않고 방송사·배급사 유튜브의 번호만 적는다(SOURCES.md). accept 는 정답으로 받아 주는 다른 표기.
const scene = (id, kind, title, info, video, ...accept) => ({ id, kind, title, info, video, accept: [title, ...accept] });

export const SCENES = [
  scene("goblin", "드라마", "도깨비", "2016 · tvN", "d4GaQ30slGI", "쓸쓸하고 찬란하神 도깨비"),
  scene("dots", "드라마", "태양의 후예", "2016 · KBS", "-GsN7_ovmJM", "태후"),
  scene("star", "드라마", "별에서 온 그대", "2013 · SBS", "PX3k11lAwc8", "별그대"),
  scene("reply", "드라마", "응답하라 1988", "2015 · tvN", "tC-1WBpy7KI", "응팔", "응답하라1988"),
  scene("cloy", "드라마", "사랑의 불시착", "2019 · tvN", "ziBd2MRyyyo", "사불"),
  scene("itaewon", "드라마", "이태원 클라쓰", "2020 · JTBC", "NSR6rWkTP5I", "이태원 클라스"),
  scene("squid", "드라마", "오징어 게임", "2021~ · 넷플릭스", "ByirCSSopew", "오겜", "오징어 게임 2"),
  scene("glory", "드라마", "더 글로리", "2022 · 넷플릭스", "ByAAFBTu_9k", "글로리"),
  scene("woo", "드라마", "이상한 변호사 우영우", "2022 · ENA", "5oDPxMgFHBg", "우영우"),
  scene("runner", "드라마", "선재 업고 튀어", "2024 · tvN", "_1K6eifXctA", "선업튀"),
  scene("ode", "영화", "국제시장", "2014", "BBEDtovULHY"),
  scene("sunny", "영화", "써니", "2011", "dPb717U_hf0", "Sunny"),
  scene("veteran", "영화", "베테랑", "2015", "hcKp68DtBb0"),
  scene("admiral", "영화", "명량", "2014", "5g-AP0kRgV8"),
  scene("assassin", "영화", "암살", "2015", "RnGxpZ75zFU"),
  scene("train", "영화", "부산행", "2016", "gr3omMEcfBY"),
  scene("insiders", "영화", "내부자들", "2015", "UCduDb1Pb0A"),
  scene("extreme", "영화", "극한직업", "2019", "wmbpsocl8DY"),
  scene("spring", "영화", "서울의 봄", "2023", "-AZ7cnwn2YI"),
  scene("outlaws", "영화", "범죄도시", "2017", "opZMlIquhvo", "범죄도시1"),
  scene("exit", "영화", "엑시트", "2019", "li4jOV5j7SI", "EXIT"),
];
