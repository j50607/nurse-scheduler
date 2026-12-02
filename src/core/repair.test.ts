import { describe, it, expect } from 'vitest'
import { generateSchedule } from './generate'
import { repairSchedule } from './repair'
import { auditSchedule } from './audit'
import { prepared } from './pipeline.testutil'

describe('repairSchedule', () => {
  it('預設資料修補後：無嚴重違規、無缺天、人數全部達標', () => {
    const { nurses, cfg, assignments } = prepared()
    const first = generateSchedule(nurses, cfg, assignments)
    const { schedule, remaining } = repairSchedule(first, nurses, cfg, { seed: 1 })
    const r = auditSchedule(schedule, nurses, cfg)
    expect(r.counts.severe).toBe(0)
    expect(r.counts.last).toBe(0)
    expect(r.counts.other).toBe(0)
    expect(remaining).toEqual([])
  })
  it('無解（需求遠大於人力）時在迭代上限內結束並回報未達成項目', () => {
    const { nurses, cfg, assignments } = prepared((_n, c) => {
      c.demand.D = 30
    })
    const first = generateSchedule(nurses, cfg, assignments)
    const t = Date.now()
    const { remaining } = repairSchedule(first, nurses, cfg, { seed: 1, maxIter: 1500 })
    expect(Date.now() - t).toBeLessThan(10000)
    expect(remaining.length).toBeGreaterThan(0)
  })
  it('相同 seed 結果相同', () => {
    const { nurses, cfg, assignments } = prepared()
    const first = generateSchedule(nurses, cfg, assignments)
    const a = repairSchedule(first, nurses, cfg, { seed: 7, maxIter: 3000 }).schedule
    const b = repairSchedule(first, nurses, cfg, { seed: 7, maxIter: 3000 }).schedule
    expect(a).toEqual(b)
  })
})

describe('新班別（D8 / N8 / H9）排班', () => {
  it('另外算人數：新班別需求達成、無嚴重違規、休息規則皆符合', () => {
    const base = prepared()
    const mk = (id: number, home: string) => ({
      id, name: `新${id}`, title: '護理師', last: '2off', role: 'Staff' as const, home, flex: false, targetDays: 14, blocked: [] as number[],
    })
    const extras = [mk(23, 'D8'), mk(24, 'D8'), mk(25, 'D8'), mk(26, 'D8'), mk(27, 'N8'), mk(28, 'N8'), mk(29, 'N8'), mk(30, 'N8'), mk(31, 'H9'), mk(32, 'H9')]
    const nurses = [...base.nurses, ...extras]
    const cfg = base.cfg
    cfg.demand.D8 = 2
    cfg.demand.N8 = 2
    cfg.demand.H9 = 1
    const first = generateSchedule(nurses, cfg, base.assignments)
    const { schedule } = repairSchedule(first, nurses, cfg, { seed: 1 })
    const r = auditSchedule(schedule, nurses, cfg)
    expect(r.counts.severe).toBe(0)
    expect(r.counts.other).toBe(0)
    expect(r.dailyCounts.D8.every(c => c.actual === 2)).toBe(true)
    expect(r.dailyCounts.N8.every(c => c.actual === 2)).toBe(true)
    expect(r.dailyCounts.H9.every(c => c.actual === 1)).toBe(true)
  })
})

describe('repairSchedule 邊界情況', () => {
  it('名單為空時不丟例外，原樣回傳', () => {
    const r = repairSchedule({}, [], prepared().cfg, { seed: 1 })
    expect(r.schedule).toEqual({})
    expect(r.remaining.length).toBeGreaterThan(0) // 沒有人，需求當然達不到
  })
  it('時間上限：無解的大名單會在上限內結束並標記 timedOut', () => {
    const base = prepared()
    const extra = Array.from({ length: 40 }, (_, i) => ({
      id: 100 + i, name: `加${i}`, title: '護理師', last: '2off', role: 'Staff' as const, home: 'D', flex: false, targetDays: 18, blocked: [] as number[],
    }))
    const nurses = [...base.nurses, ...extra]
    const cfg = base.cfg
    cfg.demand.D = 60 // 無解
    const first = generateSchedule(nurses, cfg, base.assignments)
    const t = Date.now()
    const r = repairSchedule(first, nurses, cfg, { seed: 1, timeBudgetMs: 200 })
    expect(Date.now() - t).toBeLessThan(2500)
    expect(r.timedOut).toBe(true)
    expect(r.remaining.length).toBeGreaterThan(0)
  })
  it('沒有時間上限、且能解時 timedOut 為 false', () => {
    const { nurses, cfg, assignments } = prepared()
    const r = repairSchedule(generateSchedule(nurses, cfg, assignments), nurses, cfg, { seed: 1 })
    expect(r.timedOut).toBe(false)
  })
})
