// 비공개 글·파일. 암호에서 열쇠를 만들어 AES-GCM 으로 암호화해 저장한다.
// 암호를 모르면 데이터베이스를 직접 열어도 내용을 읽을 수 없다. 암호는 저장하지 않으므로 잊으면 복구할 수 없다.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toBase64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
export const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey("raw", encoder.encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 200_000 },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function encryptBytes(key, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes));
  return { iv: toBase64(iv), data };
}

export async function decryptBytes(key, iv, data) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, data));
}

/** 객체를 암호화한다. key 는 파일 본문을 같은 열쇠로 잠글 때 쓴다. */
export async function seal(password, value) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const { iv, data } = await encryptBytes(key, encoder.encode(JSON.stringify(value)));
  return { key, sealed: { salt: toBase64(salt), iv, data: toBase64(data) } };
}

/** 암호가 틀리면 null. */
export async function unseal(password, sealed) {
  try {
    const key = await deriveKey(password, fromBase64(sealed.salt));
    const bytes = await decryptBytes(key, sealed.iv, fromBase64(sealed.data));
    return { key, value: JSON.parse(decoder.decode(bytes)) };
  } catch {
    return null;
  }
}
