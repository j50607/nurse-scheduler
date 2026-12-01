import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { auditSchedule } from './audit'
import type { Schedule, Shift } from './types'

function emptySchedule(): Schedule {
  const s: Schedule = {}
  for (const n of defaultNurses()) s[n.id] = Array<Shift>(28).fill('off')
  return s
}
const texts = (r: ReturnType<typeof auditSchedule>, kind: string) =>
  r.issues.filter(i => i.kind === kind).map(i => i.text)

describe('auditSchedule', () => {
  it('連續上班 5 天為警告，文字含第幾天', () => {
    const s = emptySchedule()
    for (let d = 0; d < 5; d++) s[4][d] = 'D'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'warning')).toContain('測試4 第5天連續上班5天')
    expect(r.counts.severe).toBe(0)
  })
  it('連續上班 6 天以上為嚴重違規', () => {
    const s = emptySchedule()
    for (let d = 0; d < 6; d++) s[4][d] = 'D'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'severe')).toContain('測試4 第6天連續上班6天')
  })
  it('「上一天休一天」連續出現計為排班模式不佳', () => {
    const s = emptySchedule()
    ;[0, 2, 4].forEach(d => (s[4][d] = 'D'))
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'pattern')[0]).toBe('測試4 有1處「一天上班一天休息」模式 (建議使用「逐日優先調整」功能優化)')
  })
  it('只檢查人數，不檢查 Leader', () => {
    const s = emptySchedule()
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    const other = texts(r, 'other')
    expect(other.some(t => t.includes('Leader'))).toBe(false)
    expect(other).toContain('第1天D班有0人，需求為7人')
    expect(r.dailyCounts.D[0]).toEqual({ actual: 0, need: 7 })
    expect(r.dailyCounts.D[6]).toEqual({ actual: 0, need: 7 })
  })
  it('天數與目標差異', () => {
    const s = emptySchedule()
    ;[0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 24, 25].forEach(d => (s[5][d] = 'D'))
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'other')).toContain('測試5 工作18天，與目標20天相差2天')
  })
  it('預約不上班日被排班為嚴重違規', () => {
    const nurses = defaultNurses()
    nurses[3].blocked = [2]
    const s = emptySchedule()
    s[4][1] = 'D'
    const r = auditSchedule(s, nurses, defaultConfig())
    expect(texts(r, 'severe')).toContain('測試4 第2天為預約不上班日，卻被排班')
  })
  it('最後排班 5D 第 1 天仍上班屬最後排班規則違規', () => {
    const s = emptySchedule()
    s[6][0] = 'D'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'last')).toContain('測試6 最後排班5D，第1天需休息')
    expect(r.counts.last).toBe(1)
  })
})

describe('auditSchedule 休息規則（勞基法第 34 條：至少 11 小時）', () => {
  it('E 班隔天接 D 班只休 8 小時，列為嚴重違規', () => {
    const s = emptySchedule()
    s[4][0] = 'E'
    s[4][1] = 'D'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'severe')).toContain('測試4 第1天E班接第2天D班，休息僅8小時（至少需11小時）')
  })
  it('N 班隔天接 D 班（無休息）違規，D 班接 E 班合規', () => {
    const s = emptySchedule()
    s[4][0] = 'N'
    s[4][1] = 'D'
    s[5][0] = 'D'
    s[5][1] = 'E'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'severe')).toContain('測試4 第1天N班接第2天D班，休息僅0小時（至少需11小時）')
    expect(texts(r, 'severe').some(t => t.startsWith('測試5'))).toBe(false)
  })
  it('新班別：N8 隔天接 H9 違規；N8 接 N8 合規', () => {
    const s = emptySchedule()
    s[4][0] = 'N8'
    s[4][1] = 'H9'
    s[5][0] = 'N8'
    s[5][1] = 'N8'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'severe')).toContain('測試4 第1天N8班接第2天H9班，休息僅4小時（至少需11小時）')
    expect(texts(r, 'severe').some(t => t.startsWith('測試5'))).toBe(false)
  })
  it('中間隔一天休息就合規', () => {
    const s = emptySchedule()
    s[4][0] = 'E'
    s[4][2] = 'D'
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'severe').some(t => t.includes('休息僅'))).toBe(false)
  })
  it('最後排班 1E，第 1 天接 D 班列為最後排班規則違規', () => {
    const s = emptySchedule()
    s[12][0] = 'D' // 測試12 last = 1E
    const r = auditSchedule(s, defaultNurses(), defaultConfig())
    expect(texts(r, 'last')).toContain('測試12 最後排班1E，第1天D班休息僅8小時（至少需11小時）')
  })
  it('可把最小休息時數調成 8 小時', () => {
    const cfg = defaultConfig()
    cfg.minRestHours = 8
    const s = emptySchedule()
    s[4][0] = 'E'
    s[4][1] = 'D'
    const r = auditSchedule(s, defaultNurses(), cfg)
    expect(texts(r, 'severe').some(t => t.includes('休息僅'))).toBe(false)
  })
  it('新班別人數另外計：D8 需求 2 人，缺人會列出且不影響 D 班統計', () => {
    const cfg = defaultConfig()
    cfg.demand.D8 = 2
    const s = emptySchedule()
    s[4][1] = 'D8'
    const r = auditSchedule(s, defaultNurses(), cfg)
    expect(texts(r, 'other')).toContain('第2天D8班有1人，需求為2人')
    expect(r.dailyCounts.D8[1]).toEqual({ actual: 1, need: 2 })
    expect(r.dailyCounts.D[1].actual).toBe(0)
  })
})

import { defaultNurses as unnamedNurses } from './defaults'

describe('姓名空白時顯示編號', () => {
  it('稽核訊息用「N號」代替空白姓名', () => {
    const s: Schedule = {}
    for (const n of unnamedNurses()) s[n.id] = Array<Shift>(28).fill('off')
    for (let d = 0; d < 5; d++) s[4][d] = 'D'
    const r = auditSchedule(s, unnamedNurses(), defaultConfig())
    expect(texts(r, 'warning')).toContain('4號 第5天連續上班5天')
  })
})
