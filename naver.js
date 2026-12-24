// 네이버 지도 "공유"로 복사한 글에서 이름·주소·링크를 뽑는다.
const LINK = /https?:\/\/(?:naver\.me|(?:[\w-]+\.)*map\.naver\.com)\/[^\s]*/i;

export const isNaverLink = (url) => new RegExp(`^${LINK.source}$`, "i").test(url || "");

export function parseShare(text) {
  const link = text.match(LINK)?.[0] ?? "";
  const lines = text.split("\n")
    .map((line) => line.replace(/https?:\/\/\S+/g, "").replace(/^\s*\[\s*네이버\s*지도\s*\]/, "").trim())
    .filter(Boolean);
  const address = lines.slice(1).find((l) => /(로|길)\s?\d|(시|도|군|구|읍|면|동|리)\s/.test(l)) ?? "";
  return { name: lines[0] ?? "", address, link };
}

/** 공유 링크가 있으면 그 장소를 그대로, 없으면 주소(또는 이름)로 검색한다. */
export function mapUrl(place) {
  if (isNaverLink(place.link)) return place.link;
  return `https://map.naver.com/p/search/${encodeURIComponent(place.address || place.name)}`;
}
