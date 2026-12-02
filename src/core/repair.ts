import type { Config, Nurse, Schedule, Shift } from './types'
import { DAYS } from './types'
import { shiftNeed } from './calendar'
import { auditSchedule, isWork, parseLast } from './audit'
import type { Issue } from './audit'
import { mulberry32 } from './rng'
import { restChecker, shiftCodes } from './shifts'

/** 越小越好；0 代表所有硬性與軟性目標都達成 */
export function penalty(s: Schedule, nurses: Nurse[], cfg: Config): number {
  let p = 0
  const shifts = shiftCodes(cfg)
  const restOk = restChecker(cfg)
  const cnt: Record<string, number[]> = {}
  for (const c of shifts) {
    cnt[c] = new Array<number>(DAYS).fill(0)
  }
  for (const n of nurses) {
    const row = s[n.id]
    const carry = parseLast(n.last).worked
    let worked = 0
    let run = 0
    for (let d = 0; d <= DAYS; d++) {
      const w = d < DAYS && isWork(row[d])
      if (d < DAYS && w) {
        worked++
        if (n.blocked.includes(d + 1)) p += 1000
        const c = row[d]
        if (cnt[c]) {
          cnt[c][d]++
        }
      }
      if (w) run++
      else {
        if (run > 0) {
          const total = run + (d - run === 0 ? carry : 0)
          if (total >= 6) p += d - run === 0 && carry > 0 ? 500 : 1000
          else if (total === 5) p += 2
        }
        run = 0
      }
    }
    // 休息不足（勞基法第 34 條）
    const last = parseLast(n.last).shift
    if (last && isWork(row[0]) && !restOk(last, row[0])) p += 1000
    for (let d = 1; d < DAYS; d++) {
      if (isWork(row[d - 1]) && isWork(row[d]) && !restOk(row[d - 1], row[d])) p += 1000
    }
    for (let i = 0; i + 4 < DAYS; ) {
      if (isWork(row[i]) && !isWork(row[i + 1]) && isWork(row[i + 2]) && !isWork(row[i + 3]) && isWork(row[i + 4])) {
        p += 2
        i += 5
      } else i++
    }
    if (n.home !== 'C') p += Math.abs(worked - n.targetDays) * 10
  }
  for (let d = 0; d < DAYS; d++) {
    for (const sh of shifts) {
      p += Math.abs(cnt[sh][d] - shiftNeed(cfg, sh)) * 20
    }
  }
  return p
}

const movable = (n: Nurse, c: Shift, codes: string[]) =>
  codes.includes(c) && (n.home === 'All' || c === n.home)

function homeShift(n: Nurse, codes: string[], rnd: () => number): string | null {
  if (codes.includes(n.home)) return n.home
  if (n.home === 'All') return codes[Math.floor(rnd() * codes.length)]
  return null
}

function repairOnce(
  input: Schedule,
  nurses: Nurse[],
  cfg: Config,
  opts: { maxIter?: number; seed?: number; deadline?: number } = {},
): { schedule: Schedule; remaining: Issue[]; timedOut: boolean } {
  const maxIter = opts.maxIter ?? 30000
  const rnd = mulberry32(opts.seed ?? 1)
  const cur: Schedule = {}
  for (const k of Object.keys(input)) cur[Number(k)] = [...input[Number(k)]]
  const staff = nurses.filter(n => n.home !== 'C')
  const codes = shiftCodes(cfg)
  if (!staff.length) {
    // 沒有可排班的人：無事可修，直接回報目前的稽核結果
    const rep = auditSchedule(cur, nurses, cfg)
    return { schedule: cur, remaining: rep.issues.filter(i => i.kind === 'severe' || i.kind === 'last' || i.kind === 'other'), timedOut: false }
  }
  let timedOut = false
  let curP = penalty(cur, nurses, cfg)
  let best: Schedule = structuredClone(cur)
  let bestP = curP
  const pickDay = () => Math.floor(rnd() * DAYS)

  for (let it = 0; it < maxIter && bestP > 0; it++) {
    if (opts.deadline && (it & 127) === 0 && Date.now() > opts.deadline) {
      timedOut = true
      break
    }
    const temp = 2 * (1 - it / maxIter) + 0.05
    const undo: Array<[number, number, Shift]> = []
    const set = (id: number, d: number, v: Shift) => {
      undo.push([id, d, cur[id][d]])
      cur[id][d] = v
    }
    const t = rnd()
    const a = staff[Math.floor(rnd() * staff.length)]
    if (t < 0.5) {
      // 把 a 的一個上班日搬到另一個休假日
      const i = pickDay()
      const j = pickDay()
      if (!movable(a, cur[a.id][i], codes) || cur[a.id][j] !== 'off' || a.blocked.includes(j + 1)) continue
      set(a.id, j, cur[a.id][i])
      set(a.id, i, 'off')
    } else if (t < 0.85) {
      // 同常駐班別的兩人互換上班日
      const b = staff[Math.floor(rnd() * staff.length)]
      if (a.id === b.id || a.home !== b.home) continue
      const i = pickDay()
      const j = pickDay()
      if (i === j) continue
      const ca = cur[a.id][i]
      const cb = cur[b.id][j]
      if (!movable(a, ca, codes) || !movable(b, cb, codes)) continue
      if (cur[a.id][j] !== 'off' || cur[b.id][i] !== 'off') continue
      if (a.blocked.includes(j + 1) || b.blocked.includes(i + 1)) continue
      set(a.id, j, ca)
      set(a.id, i, 'off')
      set(b.id, i, cb)
      set(b.id, j, 'off')
    } else {
      // 補足缺天或移除多餘天
      const worked = cur[a.id].filter(isWork).length
      const d = pickDay()
      if (worked < a.targetDays) {
        const sh = homeShift(a, codes, rnd)
        if (!sh || cur[a.id][d] !== 'off' || a.blocked.includes(d + 1)) continue
        set(a.id, d, sh)
      } else if (worked > a.targetDays) {
        if (!movable(a, cur[a.id][d], codes)) continue
        set(a.id, d, 'off')
      } else continue
    }
    const nextP = penalty(cur, nurses, cfg)
    const delta = nextP - curP
    if (delta <= 0 || rnd() < Math.exp(-delta / temp)) {
      curP = nextP
      if (curP < bestP) {
        bestP = curP
        best = structuredClone(cur)
      }
    } else {
      for (let k = undo.length - 1; k >= 0; k--) cur[undo[k][0]][undo[k][1]] = undo[k][2]
    }
  }

  const report = auditSchedule(best, nurses, cfg)
  const remaining = report.issues.filter(i => i.kind === 'severe' || i.kind === 'last' || i.kind === 'other')
  return { schedule: best, remaining, timedOut }
}

/**
 * 修補未達標時自動換 seed 重試（最多 8 次），回傳懲罰分最低者；結果仍可由 seed 重現。
 * timeBudgetMs：總時間上限（毫秒）。超過即停止並回報 timedOut；不給就不限時（測試用，結果確定）。
 */
export function repairSchedule(
  input: Schedule,
  nurses: Nurse[],
  cfg: Config,
  opts: { maxIter?: number; seed?: number; timeBudgetMs?: number } = {},
): { schedule: Schedule; remaining: Issue[]; timedOut: boolean } {
  const seed = opts.seed ?? 1
  const deadline = opts.timeBudgetMs != null ? Date.now() + opts.timeBudgetMs : undefined
  let best: { schedule: Schedule; remaining: Issue[] } | null = null
  let bestP = Infinity
  let timedOut = false
  for (let k = 0; k < 8; k++) {
    const r = repairOnce(input, nurses, cfg, { maxIter: opts.maxIter, seed: seed + k, deadline })
    const p = penalty(r.schedule, nurses, cfg)
    if (p < bestP) {
      best = r
      bestP = p
    }
    if (r.remaining.length === 0) break
    if (r.timedOut || (deadline && Date.now() > deadline)) {
      timedOut = true
      break
    }
  }
  return { schedule: best!.schedule, remaining: best!.remaining, timedOut }
}
