// 네이버 지도에서 복사한 링크나 "공유" 글에서 링크·이름·주소를 뽑는다. 링크만 있어도 된다.
const LINK = /https?:\/\/(?:naver\.me|(?:[\w-]+\.)*(?:map|place)\.naver\.com)\/[^\s]*/i;

export const isNaverLink = (url) => new RegExp(`^${LINK.source}$`, "i").test(url || "");

export function parseShare(raw) {
  // "naver.me/…" 처럼 https 없이 복사된 링크도 받는다.
  const text = raw.replace(/(^|\s)(?=(?:naver\.me|(?:[\w-]+\.)*(?:map|place)\.naver\.com)\/)/g, "$1https://");
  const link = text.match(LINK)?.[0] ?? text.match(/https?:\/\/[^\s]+/i)?.[0] ?? "";
  const lines = text.split("\n")
    .map((line) => line.replace(/https?:\/\/\S+/g, "").replace(/^\s*\[\s*네이버\s*지도\s*\]/, "").trim())
    .filter(Boolean);
  const address = lines.slice(1).find((l) => /(로|길)\s?\d|(시|도|군|구|읍|면|동|리)\s/.test(l)) ?? "";
  return { name: lines[0] ?? searchWord(link), address, link };
}

/** 검색 결과 주소(…/search/이름)라면 그 검색어를 이름으로 쓴다. */
function searchWord(link) {
  const word = link.match(/map\.naver\.com\/.*?\/search\/([^/?#]+)/i)?.[1];
  try { return word ? decodeURIComponent(word) : ""; } catch { return ""; }
}

/** 공유 링크가 있으면 그 장소를 그대로, 없으면 주소(또는 이름)로 검색한다. */
export function mapUrl(place) {
  if (isNaverLink(place.link)) return place.link;
  return `https://map.naver.com/p/search/${encodeURIComponent(place.address || place.name)}`;
}
