// 저장소 두 종류(Firebase 공유 / 이 기기)를 같은 모양으로 감싼다.
import { firebaseConfig } from "./firebase-config.js";
import { SEED } from "./seed.js";

export const COLLECTIONS = ["members", "plans", "places", "polls", "expenses", "posts", "comments", "photos", "games", "penalties", "files", "chunks", "missions", "stills"];
/** 처음부터 받아 오는 목록. 사진은 필요할 때 받는다. */
export const EAGER = COLLECTIONS.filter((c) => c !== "photos" && c !== "chunks" && c !== "stills");
export const shared = Boolean(firebaseConfig);

const SDK = "https://www.gstatic.com/firebasejs/13.5.1";
const ID_CHARS = "abcdefghijkmnpqrstuvwxyz23456789";

export function newId(length = 12) {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => ID_CHARS[b % 32]).join("");
}

/** 주소의 #t=... 값. 추측하기 어려운 이 값이 여행방 열쇠 역할을 한다. */
export function tripIdFromUrl() {
  const match = location.hash.match(/^#t=([a-z0-9]{20,40})$/);
  return match ? match[1] : null;
}

export async function createStore(tripId, onData, onError) {
  return shared ? firebaseStore(tripId, onData, onError) : localStore(onData);
}

function localStore(onData) {
  const KEY = "som-trip-data-v2";
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장소를 못 쓰는 환경 */ }
  if (!data) {
    data = Object.fromEntries(COLLECTIONS.map((c) => [c, structuredClone(SEED[c] || [])]));
  }
  const save = (col) => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* 새로고침하면 사라짐 */ }
    onData(col, data[col]);
  };
  return {
    watch(col) { onData(col, data[col] ??= []); },
    async fetch(col, field, value) { return (data[col] ?? []).filter((x) => x[field] === value); },
    async put(col, item) {
      data[col] ??= [];
      const i = data[col].findIndex((x) => x.id === item.id);
      if (i < 0) data[col].push(item); else data[col][i] = item;
      save(col);
    },
    async remove(col, id) {
      data[col] = data[col].filter((x) => x.id !== id);
      save(col);
    },
    async setKey(col, id, map, key, value) {
      const item = data[col].find((x) => x.id === id);
      if (!item) return;
      item[map] ??= {};
      if (value === null) delete item[map][key]; else item[map][key] = value;
      save(col);
    },
  };
}

async function firebaseStore(tripId, onData, onError) {
  const [{ initializeApp }, fs] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const db = fs.getFirestore(initializeApp(firebaseConfig));
  const ref = (col, id) => fs.doc(db, "trips", tripId, col, id);
  const body = ({ id, ...rest }) => rest;

  // 기본 내용은 방마다 한 번만 넣는다. 서버에서 확인해야 지운 항목이 되살아나지 않는다.
  const marker = ref("meta", "seeded");
  if (!(await fs.getDocFromServer(marker)).exists()) {
    const batch = fs.writeBatch(db);
    for (const [col, items] of Object.entries(SEED)) {
      for (const item of items) batch.set(ref(col, item.id), body(item));
    }
    batch.set(marker, { at: Date.now() });
    await batch.commit();
  }

  // 레크레이션 설명 글과 벌칙은 나중에 생겨서, 그 전에 만든 방에는 따로 한 번 넣는다.
  const recMarker = ref("meta", "seeded-rec");
  if (!(await fs.getDocFromServer(recMarker)).exists()) {
    const batch = fs.writeBatch(db);
    for (const item of SEED.games) {
      if (!(await fs.getDocFromServer(ref("games", item.id))).exists()) batch.set(ref("games", item.id), body(item));
    }
    const penalties = await fs.getDocs(fs.collection(db, "trips", tripId, "penalties"));
    if (!penalties.docs.length) for (const item of SEED.penalties) batch.set(ref("penalties", item.id), body(item));
    batch.set(recMarker, { at: Date.now() });
    await batch.commit();
  }

  const watched = new Set();

  // 쓰기는 기기에 먼저 반영되고 서버 전송은 뒤에서 이어지므로 기다리지 않는다.
  const send = (promise) => { promise.catch(onError); };

  return {
    watch(col) {
      if (watched.has(col)) return;
      watched.add(col);
      fs.onSnapshot(
        fs.collection(db, "trips", tripId, col),
        (snap) => onData(col, snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        onError,
      );
    },
    async fetch(col, field, value) {
      const snap = await fs.getDocs(fs.query(fs.collection(db, "trips", tripId, col), fs.where(field, "==", value)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async put(col, item) {
      // 사진·파일은 서버 저장이 끝나야 "올렸어요"라고 알린다.
      if (["photos", "files", "chunks", "stills"].includes(col)) return fs.setDoc(ref(col, item.id), body(item));
      send(fs.setDoc(ref(col, item.id), body(item)));
    },
    async remove(col, id) { send(fs.deleteDoc(ref(col, id))); },
    async setKey(col, id, map, key, value) {
      // 내 값만 바꿔서, 동시에 눌러도 남의 값을 덮어쓰지 않는다.
      send(fs.updateDoc(ref(col, id), { [`${map}.${key}`]: value === null ? fs.deleteField() : value }));
    },
  };
}
