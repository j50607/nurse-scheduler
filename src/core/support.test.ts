import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { analyzeSupport, buildStep1 } from './support'

describe('analyzeSupport', () => {
  it('預設資料（目標皆 20 天）：白班支援小夜 24、小夜支援大夜 32、大夜支援小夜 0', () => {
    const r = analyzeSupport(defaultNurses(), defaultConfig())
    expect(r.dToE).toBe(24)
    expect(r.eToN).toBe(32)
    expect(r.nToE).toBe(0)
  })
})

describe('buildStep1', () => {
  const withSupport = () => {
    const nurses = defaultNurses()
    const cfg = defaultConfig()
    cfg.support = (({ dToE, eToN, nToE }) => ({ dToE, eToN, nToE }))(analyzeSupport(nurses, cfg))
    return { nurses, cfg }
  }
  it('每筆支援都在第 3–26 天，且天數合計為 24 與 32', () => {
    const { nurses, cfg } = withSupport()
    const { assignments } = buildStep1(nurses, cfg)
    for (const a of assignments) {
      expect(a.startDay).toBeGreaterThanOrEqual(3)
      expect(a.startDay + a.days - 1).toBeLessThanOrEqual(26)
    }
    const sum = (f: string) => assignments.filter(a => a.from === f).reduce((s, a) => s + a.days, 0)
    expect(sum('D')).toBe(24)
    expect(sum('E')).toBe(32)
  })
  it('支援者必為可花班且常駐該班', () => {
    const { nurses, cfg } = withSupport()
    const { assignments } = buildStep1(nurses, cfg)
    for (const a of assignments) {
      const n = nurses.find(x => x.id === a.nurseId)!
      expect(n.flex).toBe(true)
      expect(n.home).toBe(a.from)
    }
  })
  it('沒有可花班人員時回傳空指派與「無支援人力」', () => {
    const { nurses, cfg } = withSupport()
    const none = nurses.map(n => ({ ...n, flex: false }))
    const r = buildStep1(none, cfg)
    expect(r.assignments).toEqual([])
    expect(r.message).toContain('無支援人力')
  })
})

describe('buildStep1 訊息用詞', () => {
  it('結尾引導使用者按「自動排班」', () => {
    const nurses = defaultNurses()
    const cfg = defaultConfig()
    cfg.support = { dToE: 3, eToN: 0, nToE: 0 }
    expect(buildStep1(nurses, cfg).message).toContain('自動排班')
  })
})
