export interface PendingReadingAudio {
  lessonModeId: string;
  sessionId: string;
  id: string;
  base64: string;
  format: string;
  createdAt: string;
  ownerKey?: string;
}

const DATABASE_NAME = 'zayd-reading-recordings';
const STORE_NAME = 'pending';
const MAX_DRAFT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function getPendingReadingOwner(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem('AiTutorUser') || 'null');
    const token = localStorage.getItem('accessToken');
    if (!token || !user?.id) return null;
    const encoded = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    if (!encoded) return null;
    // Decoding is only for cache ownership, never server authorization.
    const payload = JSON.parse(atob(encoded));
    if (payload.sub !== user.id || !['ROW', 'SAUDI'].includes(payload.region)) return null;
    if (user.region && payload.region !== user.region) return null;
    return JSON.stringify([payload.region, payload.sub]);
  } catch { return null; }
}

const scopedKey = (owner: string, lessonModeId: string) => JSON.stringify([owner, lessonModeId]);

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'lessonModeId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, resolve: (value: T) => void, reject: (error: unknown) => void) => void,
): Promise<T> {
  return openDatabase().then((database) => new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let value: T;
    transaction.oncomplete = () => {
      database.close();
      resolve(value);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
    run(store, (result) => { value = result; }, reject);
  }));
}

export function savePendingReadingAudio(value: PendingReadingAudio): Promise<void> {
  const owner = getPendingReadingOwner();
  if (!owner) return Promise.reject(new Error('Sign in to save this recording'));
  return transact<void>('readwrite', (store, resolve, reject) => {
    if (getPendingReadingOwner() !== owner) { reject(new Error('Account changed')); return; }
    const request = store.put({ ...value, ownerKey: owner, lessonModeId: scopedKey(owner, value.lessonModeId) });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export function loadPendingReadingAudio(lessonModeId: string): Promise<PendingReadingAudio | null> {
  const owner = getPendingReadingOwner();
  if (!owner) return Promise.resolve(null);
  return transact<PendingReadingAudio | null>('readonly', (store, resolve, reject) => {
    const request = store.get(scopedKey(owner, lessonModeId));
    request.onsuccess = () => {
      const value = request.result as PendingReadingAudio | undefined;
      const age = value ? Date.now() - Date.parse(value.createdAt) : NaN;
      resolve(value?.ownerKey === owner && Number.isFinite(age) && age >= 0 && age <= MAX_DRAFT_AGE_MS
        ? { ...value, lessonModeId } : null);
    };
    request.onerror = () => reject(request.error);
  }).then(value => getPendingReadingOwner() === owner ? value : null);
}

export function removePendingReadingAudio(lessonModeId: string, id: string): Promise<void> {
  const owner = getPendingReadingOwner();
  if (!owner) return Promise.resolve();
  return transact<void>('readwrite', (store, resolve, reject) => {
    const key = scopedKey(owner, lessonModeId);
    const current = store.get(key);
    current.onerror = () => reject(current.error);
    current.onsuccess = () => {
      if ((current.result as PendingReadingAudio | undefined)?.id !== id) {
        resolve();
        return;
      }
      const removal = store.delete(key);
      removal.onsuccess = () => resolve();
      removal.onerror = () => reject(removal.error);
    };
  });
}

export function createPendingAudioUrl(base64: string, format: string): string {
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: `audio/${format}` }));
}
