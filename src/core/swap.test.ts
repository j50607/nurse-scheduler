import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { trySwap } from './swap'
import type { Schedule, Shift } from './types'

const base = (): Schedule => {
  const s: Schedule = {}
  for (const n of defaultNurses()) s[n.id] = Array<Shift>(28).fill('off')
  s[4][0] = 'D'
  return s
}

describe('trySwap', () => {
  it('同一格不能交換', () => {
    const r = trySwap(base(), defaultNurses(), defaultConfig(), { nurseId: 4, day: 1 }, { nurseId: 4, day: 1 })
    expect(r.ok).toBe(false)
    expect(r.reason).toBeTruthy()
  })
  it('合法交換：同一人 D 與 off 互換', () => {
    const s = base()
    const r = trySwap(s, defaultNurses(), defaultConfig(), { nurseId: 4, day: 1 }, { nurseId: 4, day: 2 })
    expect(r.ok).toBe(true)
    expect(r.schedule[4][0]).toBe('off')
    expect(r.schedule[4][1]).toBe('D')
    expect(s[4][0]).toBe('D') // 原班表不被改動
  })
  it('換到預約不上班日會產生嚴重違規而被拒絕，原班表不變', () => {
    const nurses = defaultNurses()
    nurses[3].blocked = [2]
    const s = base()
    const r = trySwap(s, nurses, defaultConfig(), { nurseId: 4, day: 1 }, { nurseId: 4, day: 2 })
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('嚴重違規')
    expect(r.schedule[4][0]).toBe('D')
  })
})
