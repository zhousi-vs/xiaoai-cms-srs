const DB_NAME = "xiaoai-cms";
const DB_VERSION = 2;

export const STORES = [
  "works",
  "materials",
  "categories",
  "tags",
  "relations",
  "collections",
  "grants",
  "authors",
  "applications",
  "sources",
  "audits",
  "words",
  "keywords",
  "nodes",
  "edges",
  "nodeTypes",
  "relTypes",
  "meta",
] as const;

export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach((name) => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(store: StoreName, mode: IDBTransactionMode) {
  return open().then(
    (db) =>
      new Promise<IDBObjectStore>((resolve, reject) => {
        const transaction = db.transaction(store, mode);
        transaction.onerror = () => reject(transaction.error);
        resolve(transaction.objectStore(store));
      })
  );
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const objectStore = await tx(store, "readonly");
  return new Promise((resolve, reject) => {
    const req = objectStore.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function getOne<T>(store: StoreName, id: string): Promise<T | undefined> {
  const objectStore = await tx(store, "readonly");
  return new Promise((resolve, reject) => {
    const req = objectStore.get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function putOne<T>(store: StoreName, value: T): Promise<void> {
  const objectStore = await tx(store, "readwrite");
  return new Promise((resolve, reject) => {
    const req = objectStore.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteOne(store: StoreName, id: string): Promise<void> {
  const objectStore = await tx(store, "readwrite");
  return new Promise((resolve, reject) => {
    const req = objectStore.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearStore(store: StoreName): Promise<void> {
  const objectStore = await tx(store, "readwrite");
  return new Promise((resolve, reject) => {
    const req = objectStore.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearDatabase(): Promise<void> {
  for (const store of STORES) await clearStore(store);
}
