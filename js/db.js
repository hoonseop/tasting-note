// 기기 안 저장소(IndexedDB). 서버로 보내는 것은 없다.

const DB_NAME = 'tasting-note';
const DB_VERSION = 1;
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('notes')) {
        const s = db.createObjectStore('notes', { keyPath: 'id' });
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    const r = fn(s);
    if (r) r.onsuccess = () => { result = r.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export const notes = {
  all: () => tx('notes', 'readonly', (s) => s.getAll()).then((list) => list || []),
  get: (id) => tx('notes', 'readonly', (s) => s.get(id)),
  put: (note) => tx('notes', 'readwrite', (s) => s.put(note)),
  remove: (id) => tx('notes', 'readwrite', (s) => s.delete(id)),
  count: () => tx('notes', 'readonly', (s) => s.count()),
};

export const meta = {
  get: (key) => tx('meta', 'readonly', (s) => s.get(key)).then((r) => (r ? r.value : undefined)),
  set: (key, value) => tx('meta', 'readwrite', (s) => s.put({ key, value })),
  remove: (key) => tx('meta', 'readwrite', (s) => s.delete(key)),
};

// 브라우저가 공간이 부족할 때 마음대로 지우지 않도록 요청한다.
export async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* 지원하지 않으면 무시 */ }
  return false;
}
