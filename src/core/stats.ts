import type { Config, Nurse } from './types'
import { DAYS } from './types'
import { shiftNeed } from './calendar'
import { shiftCodes } from './shifts'

export interface Stats {
  totalNurses: number
  adminDays: number
  totalPersonDays: number
  average: number
  base: number
  reducible: number
  highCount: number
  lowCount: number
  lowDays: number
}

/** 參與排班的人：不含行政班（C）常駐者 */
export function pool(nurses: Nurse[]): Nurse[] {
  return nurses.filter(n => n.home !== 'C')
}

export function calcStats(nurses: Nurse[], cfg: Config): Stats {
  const p = pool(nurses)
  let total = 0
  for (const s of shiftCodes(cfg)) total += shiftNeed(cfg, s) * DAYS
  const adminDays = (nurses.length - p.length) * cfg.adminDays.length
  const count = p.length
  const average = count ? total / count : 0
  const base = Math.ceil(average)
  const reducible = Math.max(0, Math.min(count, count * base - total))
  return {
    totalNurses: nurses.length,
    adminDays,
    totalPersonDays: total,
    average,
    base,
    reducible,
    highCount: count - reducible,
    lowCount: reducible,
    lowDays: Math.max(0, base - 1),
  }
}

export function autoFillTargets(nurses: Nurse[], stats: Stats): Nurse[] {
  const p = pool(nurses)
  const order = [...p].sort((a, b) => Number(b.role === 'Leader') - Number(a.role === 'Leader') || a.id - b.id)
  const high = new Set(order.slice(0, stats.highCount).map(n => n.id))
  return nurses.map(n =>
    n.home === 'C' ? n : { ...n, targetDays: high.has(n.id) ? stats.base : stats.lowDays },
  )
}
