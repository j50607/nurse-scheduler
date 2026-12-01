import { describe, it, expect } from 'vitest'
import { defaultNurses, defaultConfig } from './defaults'

describe('defaults', () => {
  it('預填 22 個空白姓名的位置，第 1 人為副護理長（可花班）', () => {
    const n = defaultNurses()
    expect(n.length).toBe(22)
    expect(n.every(x => x.name === '')).toBe(true)
    expect(n[0].title).toBe('副護理長')
    expect(n[0].flex).toBe(true)
  })
  it('最後排班與目標天數依原站預設', () => {
    const n = defaultNurses()
    expect(n[5].last).toBe('5D')
    expect(n[1].last).toBe('1D')
    expect(n[11].last).toBe('1E')
    expect(n[17].last).toBe('1N')
    expect(n.every(x => x.targetDays === 20)).toBe(true)
  })
  it('預設每日人數：D 7、E 4、N 3，新班別 0（不分平假日）', () => {
    const c = defaultConfig()
    expect(c.demand.D).toBe(7)
    expect(c.demand.E).toBe(4)
    expect(c.demand.N).toBe(3)
    expect([c.demand.D8, c.demand.N8, c.demand.N12, c.demand.H9]).toEqual([0, 0, 0, 0])
    expect(c.startDate).toBe('2025-12-01')
  })
})
