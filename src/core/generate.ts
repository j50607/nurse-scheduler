import type { Config, Nurse, Schedule, Shift } from './types'
import { DAYS } from './types'
import { shiftNeed } from './calendar'
import { parseLast, isWork } from './audit'
import { restChecker, shiftCodes } from './shifts'
import type { SupportAssignment } from './support'

const MAX_RUN = 5

function eligibleShifts(n: Nurse, codes: string[]): string[] {
  if (codes.includes(n.home)) return [n.home]
  if (n.home === 'All') return codes
  return []
}

/** 貪婪初排：先放支援與行政班，再逐日逐班（依班別順序）依天數緊迫度補人 */
export function generateSchedule(nurses: Nurse[], cfg: Config, assignments: SupportAssignment[]): Schedule {
  const s: Schedule = {}
  for (const n of nurses) s[n.id] = Array<Shift>(DAYS).fill('off')

  const blocked = (n: Nurse, d: number) => n.blocked.includes(d)
  const codes = shiftCodes(cfg)
  const restOk = restChecker(cfg)
  const lastShift: Record<number, string | null> = {}
  for (const n of nurses) lastShift[n.id] = parseLast(n.last).shift
  /** 放 sh 班不會與前一天、後一天（可能是已固定的支援或行政班）的班別間隔不足 */
  const restFits = (n: Nurse, d: number, sh: string) => {
    const prev = d === 1 ? lastShift[n.id] : s[n.id][d - 2]
    if (prev && prev !== 'off' && !restOk(prev, sh)) return false
    const next = d < DAYS ? s[n.id][d] : 'off'
    return next === 'off' || restOk(sh, next)
  }

  // 強制格：支援班、行政班
  for (const a of assignments) {
    const n = nurses.find(x => x.id === a.nurseId)
    if (!n) continue
    for (let d = a.startDay; d < a.startDay + a.days && d <= DAYS; d++) if (!blocked(n, d)) s[n.id][d - 1] = a.to
  }
  for (const n of nurses) {
    const isAdmin = n.home === 'C' || cfg.deputyIds.includes(n.id)
    if (!isAdmin) continue
    for (const d of cfg.adminDays) s[n.id][d - 1] = 'C'
  }

  const forcedCount = (n: Nurse) => s[n.id].filter(isWork).length
  const quota: Record<number, number> = {}
  const streak: Record<number, number> = {}
  for (const n of nurses) {
    quota[n.id] = Math.max(0, n.targetDays - forcedCount(n))
    streak[n.id] = parseLast(n.last).worked
  }

  const availAhead = (n: Nurse, from: number) => {
    let c = 0
    for (let j = from; j <= DAYS; j++) if (s[n.id][j - 1] === 'off' && !blocked(n, j)) c++
    return c
  }

  for (let d = 1; d <= DAYS; d++) {
    const newlyPlaced = new Set<number>()
    for (const sh of codes) {
      const need = shiftNeed(cfg, sh)
      const onShift = nurses.filter(n => s[n.id][d - 1] === sh)
      let slots = need - onShift.length

      const score = (n: Nurse) => {
        const urgency = quota[n.id] / Math.max(1, availAhead(n, d))
        const row = s[n.id]
        let v = urgency
        const run = streak[n.id]
        if (run >= 4) v -= 0.3
        else if (run >= 1) v += 0.1
        if (d >= 3 && isWork(row[d - 3]) && !isWork(row[d - 2])) v -= 0.1
        return v
      }
      const candidates = nurses
        .filter(
          n =>
            s[n.id][d - 1] === 'off' &&
            eligibleShifts(n, codes).includes(sh) &&
            restFits(n, d, sh) &&
            !blocked(n, d) &&
            quota[n.id] > 0 &&
            streak[n.id] < MAX_RUN &&
            !newlyPlaced.has(n.id),
        )
        .sort((a, b) => score(b) - score(a))

      const pick = (n: Nurse) => {
        s[n.id][d - 1] = sh
        quota[n.id]--
        newlyPlaced.add(n.id)
        slots--
      }
      for (const n of candidates) {
        if (slots <= 0) break
        if (!newlyPlaced.has(n.id)) pick(n)
      }
    }
    for (const n of nurses) streak[n.id] = isWork(s[n.id][d - 1]) ? streak[n.id] + 1 : 0
  }
  return s
}
