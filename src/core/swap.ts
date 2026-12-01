import type { Config, Nurse, Schedule } from './types'
import { auditSchedule } from './audit'
import type { AuditReport } from './audit'

export interface Cell {
  nurseId: number
  day: number
}

export interface SwapResult {
  ok: boolean
  schedule: Schedule
  reason?: string
  report: AuditReport
}

const copy = (s: Schedule): Schedule => {
  const out: Schedule = {}
  for (const k of Object.keys(s)) out[Number(k)] = [...s[Number(k)]]
  return out
}

/** 交換兩格；交換後重新稽核，嚴重或最後排班違規增加就拒絕。不會改動傳入的班表。 */
export function trySwap(s: Schedule, nurses: Nurse[], cfg: Config, a: Cell, b: Cell): SwapResult {
  const before = auditSchedule(s, nurses, cfg)
  if (a.nurseId === b.nurseId && a.day === b.day) {
    return { ok: false, schedule: copy(s), reason: '請選擇兩個不同的格子', report: before }
  }
  const next = copy(s)
  const ra = next[a.nurseId]
  const rb = next[b.nurseId]
  if (!ra || !rb) return { ok: false, schedule: copy(s), reason: '找不到護理師', report: before }
  const tmp = ra[a.day - 1]
  ra[a.day - 1] = rb[b.day - 1]
  rb[b.day - 1] = tmp
  const after = auditSchedule(next, nurses, cfg)
  const worse = after.counts.severe > before.counts.severe || after.counts.last > before.counts.last
  if (worse) {
    const added = after.issues.filter(i => i.kind === 'severe' || i.kind === 'last').map(i => i.text)
    const fresh = added.filter(t => !before.issues.some(i => i.text === t))
    return { ok: false, schedule: copy(s), reason: `交換後出現嚴重違規：${fresh.join('；')}`, report: before }
  }
  return { ok: true, schedule: next, report: after }
}
