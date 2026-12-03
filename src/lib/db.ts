import type { Session, Settings, Workout } from './types';

/**
 * Cada conta tem seu próprio banco IndexedDB (`settrack-user-<id>`), o que
 * garante isolamento total entre perfis deste dispositivo. O banco antigo
 * (`fittrack`) continua sendo o modo "sem conta" e nunca é apagado.
 */
export const LEGACY_DB_NAME = 'fittrack';
const DB_VERSION = 1;

const STORE_WORKOUTS = 'workouts';
const STORE_SESSIONS = 'sessions';
const STORE_META = 'meta';

let currentDbName = LEGACY_DB_NAME;
let dbPromise: Promise<IDBDatabase> | null = null;

function openDbFor(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador não suporta armazenamento local (IndexedDB).'));
      return;
    }
    const request = indexedDB.open(dbName, DB_VERSION);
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
}

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openDbFor(currentDbName);
  return dbPromise;
}

/**
 * Troca o banco ativo (conta atual). A conexão anterior é fechada: manter uma
 * conexão aberta com o banco de outra conta impede o `deleteDatabase` de
 * concluir quando a conta é excluída.
 */
export function selectDatabase(dbName: string): void {
  if (dbName === currentDbName) return;
  const previous = dbPromise;
  if (previous) {
    void previous.then((db) => db.close()).catch(() => undefined);
  }
  currentDbName = dbName;
  dbPromise = null;
}

export function currentDatabaseName(): string {
  return currentDbName;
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

function readStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const request = tx.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error ?? new Error('Falha ao ler o armazenamento local.'));
  });
}

function readMeta<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const request = tx.objectStore(STORE_META).get(key);
    request.onsuccess = () => {
      const record = request.result as { key: string; value: T } | undefined;
      resolve(record ? record.value : null);
    };
    request.onerror = () => reject(request.error ?? new Error('Falha ao ler o armazenamento local.'));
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
  await Promise.all([
    deleteMeta('activeSession'),
    deleteMeta('restTimer'),
    deleteMeta('settings'),
    deleteMeta('profile'),
  ]);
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

/** Lê um banco específico sem alterar o banco ativo (usado na migração). */
export async function readNamedDatabase(
  dbName: string,
): Promise<{ workouts: Workout[]; sessions: Session[]; settings: Settings | null }> {
  const db = await openDbFor(dbName);
  try {
    const [workouts, sessions, settings] = await Promise.all([
      readStore<Workout>(db, STORE_WORKOUTS),
      readStore<Session>(db, STORE_SESSIONS),
      readMeta<Settings>(db, 'settings'),
    ]);
    return { workouts, sessions, settings };
  } finally {
    db.close();
  }
}

/** Remove o banco de uma conta (exclusão de conta). */
export async function deleteNamedDatabase(dbName: string): Promise<void> {
  if (dbName === currentDbName) {
    const pending = dbPromise;
    dbPromise = null;
    if (pending) {
      // Fecha antes de pedir a exclusão: uma conexão aberta bloqueia o delete.
      try {
        (await pending).close();
      } catch {
        /* a conexão já estava fechada ou não chegou a abrir */
      }
    }
  }
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(dbName);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Falha ao remover os dados da conta.'));
    request.onblocked = () => resolve();
  });
}
