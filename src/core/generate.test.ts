import { describe, it, expect } from 'vitest'
import { generateSchedule } from './generate'
import { prepared } from './pipeline.testutil'
import { isWork } from './audit'

describe('generateSchedule', () => {
  it('每人 28 天、天數不超過目標，支援日顯示支援班別', () => {
    const { nurses, cfg, assignments } = prepared()
    const s = generateSchedule(nurses, cfg, assignments)
    for (const n of nurses) {
      expect(s[n.id].length).toBe(28)
      expect(s[n.id].filter(isWork).length).toBeLessThanOrEqual(n.targetDays)
    }
    for (const a of assignments) {
      for (let d = a.startDay; d < a.startDay + a.days; d++) expect(s[a.nurseId][d - 1]).toBe(a.to)
    }
  })
  it('預約不上班日一律 off；5D 者第 1 天休息', () => {
    const { nurses, cfg, assignments } = prepared((n) => {
      n[3].blocked = [2, 3, 10]
    })
    const s = generateSchedule(nurses, cfg, assignments)
    expect([1, 2, 9].map(i => s[4][i])).toEqual(['off', 'off', 'off'])
    expect(s[6][0]).toBe('off')
  })
  it('行政班日期：副護理長該日排 C', () => {
    const { nurses, cfg, assignments } = prepared((_n, c) => {
      c.adminDays = [3, 4]
      c.deputyIds = [1]
    })
    const s = generateSchedule(nurses, cfg, assignments)
    expect(s[1][2]).toBe('C')
    expect(s[1][3]).toBe('C')
  })
})
