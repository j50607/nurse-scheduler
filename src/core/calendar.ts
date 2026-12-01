import type { Config, WorkShift } from './types'
import { DAYS } from './types'

export function parseDayList(text: string): { days: number[]; invalid: string[] } {
  const days: number[] = []
  const invalid: string[] = []
  for (const raw of text.split(/[,，\s]+/)) {
    const t = raw.trim()
    if (!t) continue
    const n = Number(t)
    if (Number.isInteger(n) && n >= 1 && n <= DAYS) {
      if (!days.includes(n)) days.push(n)
    } else invalid.push(t)
  }
  return { days, invalid }
}

/** 0 = 週日 */
export function weekdayOf(cfg: Config, day: number): number {
  const [y, m, d] = cfg.startDate.split('-').map(Number)
  return new Date(y, m - 1, d + day - 1).getDay()
}

export function dateOf(cfg: Config, day: number): Date {
  const [y, m, d] = cfg.startDate.split('-').map(Number)
  return new Date(y, m - 1, d + day - 1)
}

export function isHoliday(cfg: Config, day: number): boolean {
  return weekdayOf(cfg, day) === 0 || cfg.holidays.includes(day)
}

/** 某班別每日所需人數（不分平日假日） */
export function shiftNeed(cfg: Config, shift: WorkShift): number {
  return cfg.demand[shift] ?? 0
}
