import type { Config, Schedule, ShiftDef } from './types'

/** 內建 7 個班別；時間為自上班當日 00:00 起算的小時，夜班記在上班那天 */
export function defaultShifts(): ShiftDef[] {
  return [
    { code: 'D', name: '白班', start: 8, end: 16, bg: '#d9f2e1', fg: '#1d7a3a', builtin: true },
    { code: 'E', name: '小夜班', start: 16, end: 24, bg: '#dbeafe', fg: '#0a58c9', builtin: true },
    { code: 'N', name: '大夜班', start: 24, end: 32, bg: '#ffe0dd', fg: '#c0291d', builtin: true },
    { code: 'D8', name: '早8到晚8', start: 8, end: 20, bg: '#fff1b8', fg: '#8a6a00', builtin: true },
    { code: 'N8', name: '晚8到早8', start: 20, end: 32, bg: '#e6dcff', fg: '#5a35c9', builtin: true },
    { code: 'N12', name: '晚12到中午12', start: 24, end: 36, bg: '#ffd9ee', fg: '#b0246f', builtin: true },
    { code: 'H9', name: '中午12到晚12', start: 12, end: 24, bg: '#d2f1f4', fg: '#0b6b78', builtin: true },
  ]
}

/** 行政班 C 的固定時段 */
const ADMIN_TIME = { start: 8, end: 16 }
/** 一定會顯示的班別 */
export const CLASSIC = ['D', 'E', 'N']

export const shiftCodes = (cfg: Config): string[] => cfg.shifts.map(s => s.code)

export function shiftDef(cfg: Config, code: string): ShiftDef | undefined {
  return cfg.shifts.find(s => s.code === code)
}

export function fmtHour(h: number): string {
  return `${String(Math.floor(h) % 24).padStart(2, '0')}:00`
}

export function timesOf(cfg: Config, code: string): { start: number; end: number } | null {
  if (code === 'C') return ADMIN_TIME
  const d = shiftDef(cfg, code)
  return d ? { start: d.start, end: d.end } : null
}

/** 前一天上 prev 班、隔天上 next 班之間的休息小時；任一邊不是班別（休或未知）回傳 null */
export function restGap(cfg: Config, prev: string, next: string): number | null {
  const a = timesOf(cfg, prev)
  const b = timesOf(cfg, next)
  if (!a || !b) return null
  return 24 + b.start - a.end
}

export function restOk(cfg: Config, prev: string, next: string): boolean {
  const g = restGap(cfg, prev, next)
  return g === null || g >= cfg.minRestHours
}

/** 效能用：事先建好時段表，回傳 (prev,next)=>是否合規 */
export function restChecker(cfg: Config): (prev: string, next: string) => boolean {
  const times = new Map<string, { start: number; end: number }>()
  for (const s of cfg.shifts) times.set(s.code, { start: s.start, end: s.end })
  times.set('C', ADMIN_TIME)
  const min = cfg.minRestHours
  return (prev, next) => {
    const a = times.get(prev)
    const b = times.get(next)
    return !a || !b || 24 + b.start - a.end >= min
  }
}

/** D、E、N 固定顯示；其他班別有人數需求或已被排班才顯示 */
export function activeShifts(cfg: Config, s?: Schedule): string[] {
  const used = new Set<string>()
  if (s) for (const row of Object.values(s)) for (const c of row) used.add(c)
  return cfg.shifts
    .filter(d => {
      if (CLASSIC.includes(d.code) || used.has(d.code)) return true
      return (cfg.demand[d.code] ?? 0) > 0
    })
    .map(d => d.code)
}
