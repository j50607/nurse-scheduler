import type { Config, Nurse, Schedule } from './types'
import { DAYS } from './types'
import { auditSchedule } from './audit'

export interface HistorySummary {
  severe: number
  warning: number
  last: number
  pattern: number
  other: number
}

/** 一筆歷史班表：連同當時的人員與設定一起存成快照 */
export interface HistoryRecord {
  id: string
  title: string
  savedAt: string
  startDate: string
  nurses: Nurse[]
  cfg: Config
  schedule: Schedule
  summary: HistorySummary
}

/** 儲存層介面：現在用瀏覽器 IndexedDB，之後要換成後端（如 MySQL）只需換實作 */
export interface HistoryRepo {
  list(): Promise<HistoryRecord[]>
  get(id: string): Promise<HistoryRecord | undefined>
  put(r: HistoryRecord): Promise<void>
  remove(id: string): Promise<void>
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export function createRecord(
  title: string,
  nurses: Nurse[],
  cfg: Config,
  schedule: Schedule,
  now: Date = new Date(),
  idGen: () => string = newId,
): HistoryRecord {
  const n = clone(nurses)
  const c = clone(cfg)
  const s = clone(schedule)
  const a = auditSchedule(s, n, c)
  return {
    id: idGen(),
    title: title.trim() || `${c.startDate} 四週班表`,
    savedAt: now.toISOString(),
    startDate: c.startDate,
    nurses: n,
    cfg: c,
    schedule: s,
    summary: { severe: a.counts.severe, warning: a.counts.warning, last: a.counts.last, pattern: a.counts.pattern, other: a.counts.other },
  }
}

const newestFirst = (a: HistoryRecord, b: HistoryRecord) => b.savedAt.localeCompare(a.savedAt)

export class MemoryRepo implements HistoryRepo {
  private data = new Map<string, HistoryRecord>()
  async list() {
    return [...this.data.values()].sort(newestFirst)
  }
  async get(id: string) {
    return this.data.get(id)
  }
  async put(r: HistoryRecord) {
    this.data.set(r.id, clone(r))
  }
  async remove(id: string) {
    this.data.delete(id)
  }
}

const APP = 'nurse-scheduler'
const VERSION = 1

export function serializeBackup(records: HistoryRecord[]): string {
  return JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), records }, null, 2)
}

const isRecord = (r: unknown): r is HistoryRecord => {
  const x = r as HistoryRecord
  if (!x || typeof x.id !== 'string' || typeof x.title !== 'string' || typeof x.savedAt !== 'string') return false
  if (!Array.isArray(x.nurses) || !x.cfg || typeof x.cfg !== 'object' || !x.schedule || typeof x.schedule !== 'object') return false
  return Object.values(x.schedule).every(row => Array.isArray(row) && row.length === DAYS)
}

export function parseBackup(text: string): { records: HistoryRecord[]; error?: string } {
  let data: { app?: string; version?: number; records?: unknown[] }
  try {
    data = JSON.parse(text)
  } catch {
    return { records: [], error: '檔案不是有效的備份格式（無法解析）' }
  }
  if (data?.app !== APP) return { records: [], error: '這不是本系統匯出的備份檔' }
  if (data.version !== VERSION) return { records: [], error: `不支援的備份版本：${data.version}` }
  if (!Array.isArray(data.records)) return { records: [], error: '備份檔內容缺少班表資料' }
  const bad = data.records.findIndex(r => !isRecord(r))
  if (bad >= 0) return { records: [], error: `備份檔第 ${bad + 1} 筆資料損毀或格式不符` }
  return { records: data.records as HistoryRecord[] }
}

/** 同 id 覆蓋；回傳匯入筆數 */
export async function importRecords(repo: HistoryRepo, records: HistoryRecord[]): Promise<number> {
  for (const r of records) await repo.put(r)
  return records.length
}
