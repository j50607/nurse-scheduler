import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { parseDayList, isHoliday, shiftNeed } from './calendar'
import { calcStats, autoFillTargets } from './stats'

describe('calendar', () => {
  it('parseDayList 只收 1-28，其餘列為 invalid', () => {
    expect(parseDayList('1, 2, 40, x')).toEqual({ days: [1, 2], invalid: ['40', 'x'] })
    expect(parseDayList('')).toEqual({ days: [], invalid: [] })
  })
  it('週日與輸入的國定假日為假日', () => {
    const cfg = defaultConfig()
    expect(isHoliday(cfg, 7)).toBe(true) // 12/7 週日
    expect(isHoliday(cfg, 6)).toBe(false) // 12/6 週六
    cfg.holidays = [6]
    expect(isHoliday(cfg, 6)).toBe(true)
  })
  it('shiftNeed 每班一個每日人數，不分平假日', () => {
    const cfg = defaultConfig()
    expect(shiftNeed(cfg, 'D')).toBe(7)
    expect(shiftNeed(cfg, 'E')).toBe(4)
    expect(shiftNeed(cfg, 'XX')).toBe(0)
  })
})

describe('calcStats', () => {
  it('預設資料：392 人天、平均 17.82、基準 18、可減 4（18 人排 18、4 人排 17）', () => {
    const s = calcStats(defaultNurses(), defaultConfig())
    expect(s.totalNurses).toBe(22)
    expect(s.totalPersonDays).toBe(392)
    expect(Math.round(s.average * 100) / 100).toBe(17.82)
    expect(s.base).toBe(18)
    expect(s.reducible).toBe(4)
    expect(s.highCount).toBe(18)
    expect(s.lowCount).toBe(4)
    expect(s.lowDays).toBe(17)
  })
  it('autoFillTargets：18 人 18 天、4 人 17 天，Leader 優先拿高天數', () => {
    const nurses = defaultNurses()
    const out = autoFillTargets(nurses, calcStats(nurses, defaultConfig()))
    expect(out.filter(n => n.targetDays === 18).length).toBe(18)
    expect(out.filter(n => n.targetDays === 17).length).toBe(4)
    expect(out.filter(n => n.role === 'Leader').every(n => n.targetDays === 18)).toBe(true)
  })
})

describe('calcStats 含新班別', () => {
  it('D8 每日需求 2 人，總人天數增加 56（28 天 × 2）', () => {
    const cfg = defaultConfig()
    cfg.demand.D8 = 2
    expect(calcStats(defaultNurses(), cfg).totalPersonDays).toBe(392 + 56)
  })
})
