import type { Session, Workout } from './types';

const DB_NAME = 'fittrack';
const DB_VERSION = 1;

const STORE_WORKOUTS = 'workouts';
const STORE_SESSIONS = 'sessions';
const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador não suporta armazenamento local (IndexedDB).'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORKOUTS)) {
        db.createObjectStore(STORE_WORKOUTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        store.createIndex('startedAt', 'startedAt');
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir o banco local.'));
    request.onblocked = () => reject(new Error('O banco local está bloqueado por outra aba.'));
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha no armazenamento local.'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    let result: T;
    let settled = false;
    run(tx.objectStore(storeName)).then((value) => {
      result = value;
    }, reject);
    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    tx.onerror = () => {
      if (settled) return;
      settled = true;
      reject(tx.error ?? new Error('Falha ao gravar no armazenamento local.'));
    };
    tx.onabort = () => {
      if (settled) return;
      settled = true;
      reject(tx.error ?? new Error('Operação cancelada no armazenamento local.'));
    };
  });
}

export async function loadAllData(): Promise<{ workouts: Workout[]; sessions: Session[] }> {
  const [workouts, sessions] = await Promise.all([
    withStore<Workout[]>(STORE_WORKOUTS, 'readonly', (s) => requestToPromise(s.getAll())),
    withStore<Session[]>(STORE_SESSIONS, 'readonly', (s) => requestToPromise(s.getAll())),
  ]);
  return {
    workouts: workouts.sort((a, b) => a.createdAt - b.createdAt),
    sessions: sessions.sort((a, b) => b.startedAt - a.startedAt),
  };
}

export async function putWorkout(workout: Workout): Promise<void> {
  await withStore(STORE_WORKOUTS, 'readwrite', async (s) => {
    await requestToPromise(s.put(workout));
  });
}

export async function removeWorkout(id: string): Promise<void> {
  await withStore(STORE_WORKOUTS, 'readwrite', async (s) => {
    await requestToPromise(s.delete(id));
  });
}

export async function putSession(session: Session): Promise<void> {
  await withStore(STORE_SESSIONS, 'readwrite', async (s) => {
    await requestToPromise(s.put(session));
  });
}

export async function removeSession(id: string): Promise<void> {
  await withStore(STORE_SESSIONS, 'readwrite', async (s) => {
    await requestToPromise(s.delete(id));
  });
}

export async function getMeta<T>(key: string): Promise<T | null> {
  const record = await withStore<{ key: string; value: T } | undefined>(
    STORE_META,
    'readonly',
    (s) => requestToPromise(s.get(key)),
  );
  return record ? record.value : null;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  await withStore(STORE_META, 'readwrite', async (s) => {
    await requestToPromise(s.put({ key, value }));
  });
}

export async function deleteMeta(key: string): Promise<void> {
  await withStore(STORE_META, 'readwrite', async (s) => {
    await requestToPromise(s.delete(key));
  });
}

export async function replaceAllData(workouts: Workout[], sessions: Session[]): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_WORKOUTS, STORE_SESSIONS], 'readwrite');
    tx.objectStore(STORE_WORKOUTS).clear();
    tx.objectStore(STORE_SESSIONS).clear();
    for (const workout of workouts) tx.objectStore(STORE_WORKOUTS).put(workout);
    for (const session of sessions) tx.objectStore(STORE_SESSIONS).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao substituir os dados.'));
  });
}

export async function clearAllData(): Promise<void> {
  await replaceAllData([], []);
  await deleteMeta('activeSession');
  await deleteMeta('restTimer');
}

export async function storageUsage(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  } catch {
    return null;
  }
}
