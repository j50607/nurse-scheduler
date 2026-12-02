import { reactive, ref, shallowRef } from 'vue'
import type { Config, Nurse, Schedule } from './core/types'
import type { AuditReport } from './core/audit'
import type { SupportAssignment } from './core/support'
import { defaultConfig, defaultNurses, normalizeDemand } from './core/defaults'
import { auditSchedule } from './core/audit'
import { NAME_MAX } from './core/nurse'
import type { HistoryRecord } from './core/history'

const KEY = 'nurse-scheduler:v1'


export interface StorageLike {
  getItem(k: string): string | null
  setItem(k: string, v: string): void
  removeItem(k: string): void
}

export function createStore(storage: StorageLike | null = typeof localStorage !== 'undefined' ? localStorage : null) {
  const page = ref<'input' | 'schedule' | 'history'>('input')
  const nurses = reactive<Nurse[]>(defaultNurses())
  const cfg = reactive<Config>(defaultConfig())
  const schedule = shallowRef<Schedule | null>(null)
  const report = shallowRef<AuditReport | null>(null)
  const assignments = shallowRef<SupportAssignment[]>([])
  const step1Done = ref(false)
  const step1Message = ref('')
  let lastRemoved: Nurse | null = null

  const saveLocal = () => {
    try {
      storage?.setItem(KEY, JSON.stringify({ nurses, cfg }))
    } catch {
      /* 儲存失敗時不影響操作 */
    }
  }
  const loadLocal = () => {
    try {
      const raw = storage?.getItem(KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as { nurses: Nurse[]; cfg: Config }
      nurses.splice(0, nurses.length, ...saved.nurses)
      const d = defaultConfig()
      Object.assign(cfg, d, saved.cfg, {
        demand: normalizeDemand(d.demand, saved.cfg.demand),
        shifts: saved.cfg.shifts?.length ? saved.cfg.shifts : d.shifts,
        minRestHours: saved.cfg.minRestHours ?? d.minRestHours,
      })
    } catch {
      /* 損毀的資料直接忽略 */
    }
  }
  const clearAll = () => {
    try {
      storage?.removeItem(KEY)
    } catch {
      /* ignore */
    }
    nurses.splice(0, nurses.length, ...defaultNurses())
    Object.assign(cfg, defaultConfig())
    schedule.value = null
    report.value = null
    assignments.value = []
    step1Done.value = false
    page.value = 'input'
  }
  /** 載入歷史班表：以快照取代目前的人員、設定與班表 */
  const applySnapshot = (r: HistoryRecord) => {
    const snap = JSON.parse(JSON.stringify(r)) as HistoryRecord
    nurses.splice(0, nurses.length, ...snap.nurses)
    const d = defaultConfig()
    Object.assign(cfg, d, snap.cfg, { demand: normalizeDemand(d.demand, snap.cfg.demand) })
    schedule.value = snap.schedule
    report.value = auditSchedule(snap.schedule, snap.nurses, snap.cfg)
    assignments.value = []
    step1Message.value = ''
    step1Done.value = true
    page.value = 'schedule'
    saveLocal()
  }
  const addNurse = () => {
    lastRemoved = null
    const id = nurses.length ? Math.max(...nurses.map(n => n.id)) + 1 : 1
    nurses.push({ id, name: '', title: '護理師', last: '2off', role: 'Staff', home: 'D', flex: false, targetDays: 20, blocked: [] })
  }
  const removeLast = (): Nurse | undefined => {
    const n = nurses.pop()
    lastRemoved = n ? JSON.parse(JSON.stringify(n)) : null
    return n
  }
  /** 復原最近一次「移除最後一位」；只能復原一次，且編號不能已被佔用 */
  const undoRemove = (): boolean => {
    const n = lastRemoved
    lastRemoved = null
    if (!n || nurses.some(x => x.id === n.id)) return false
    nurses.push(n)
    return true
  }
  const fillNames = (text: string) => {
    const names = text.split(/[,，]+/).map(s => s.trim().slice(0, NAME_MAX)).filter(Boolean)
    names.forEach((name, i) => {
      if (i >= nurses.length) addNurse()
      nurses[i].name = name
    })
  }
  const fillDefaultRoles = () =>
    defaultNurses().forEach((d, i) => {
      if (nurses[i]) {
        nurses[i].title = d.title
        nurses[i].role = d.role
      }
    })

  return { page, nurses, cfg, schedule, report, assignments, step1Done, step1Message, applySnapshot, saveLocal, loadLocal, clearAll, addNurse, removeLast, undoRemove, fillNames, fillDefaultRoles }
}

let shared: ReturnType<typeof createStore> | null = null
export function useStore() {
  if (!shared) {
    shared = createStore()
    shared.loadLocal()
  }
  return shared
}
