import type { HistoryRecord, HistoryRepo } from './history'

const DB = 'nurse-scheduler'
const STORE = 'history'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    db =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        tx.oncomplete = () => {
          db.close()
          resolve(req.result)
        }
        tx.onerror = tx.onabort = () => {
          db.close()
          reject(tx.error)
        }
      }),
  )
}

/** 瀏覽器 IndexedDB 實作。資料只存在這台電腦的這個瀏覽器。 */
export class IdbRepo implements HistoryRepo {
  async list() {
    const all = await run<HistoryRecord[]>('readonly', s => s.getAll())
    return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  }
  async get(id: string) {
    return run<HistoryRecord | undefined>('readonly', s => s.get(id))
  }
  async put(r: HistoryRecord) {
    await run('readwrite', s => s.put(JSON.parse(JSON.stringify(r))))
  }
  async remove(id: string) {
    await run('readwrite', s => s.delete(id))
  }
}
