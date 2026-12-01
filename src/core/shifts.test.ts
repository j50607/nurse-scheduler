import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { restGap, restOk, fmtHour, activeShifts, shiftCodes } from './shifts'

describe('shifts', () => {
  const cfg = defaultConfig()
  it('預設有 7 個班別，順序為 D E N D8 N8 N12 H9', () => {
    expect(shiftCodes(cfg)).toEqual(['D', 'E', 'N', 'D8', 'N8', 'N12', 'H9'])
  })
  it('相鄰兩天的休息間隔（小時）', () => {
    expect(restGap(cfg, 'D', 'D')).toBe(16)
    expect(restGap(cfg, 'E', 'D')).toBe(8)
    expect(restGap(cfg, 'N', 'D')).toBe(0)
    expect(restGap(cfg, 'N', 'E')).toBe(8)
    expect(restGap(cfg, 'N', 'N')).toBe(16)
    expect(restGap(cfg, 'H9', 'D8')).toBe(8)
    expect(restGap(cfg, 'N8', 'H9')).toBe(4)
    expect(restGap(cfg, 'N12', 'N8')).toBe(8)
    expect(restGap(cfg, 'D8', 'N12')).toBe(28)
    expect(restGap(cfg, 'C', 'D')).toBe(16)
  })
  it('off 或未知班別不受限（restGap 為 null、restOk 為 true）', () => {
    expect(restGap(cfg, 'off', 'D')).toBeNull()
    expect(restOk(cfg, 'off', 'D')).toBe(true)
  })
  it('以 11 小時判斷：E→D 與 N→D 不行，D→E 可以', () => {
    expect(restOk(cfg, 'E', 'D')).toBe(false)
    expect(restOk(cfg, 'N', 'D')).toBe(false)
    expect(restOk(cfg, 'D', 'E')).toBe(true)
    expect(restOk(cfg, 'N8', 'N8')).toBe(true) // 間隔 12 小時
  })
  it('最小休息時數可調整', () => {
    const c = defaultConfig()
    c.minRestHours = 8
    expect(restOk(c, 'E', 'D')).toBe(true)
  })
  it('fmtHour 把超過 24 的小時折回當日時間', () => {
    expect(fmtHour(8)).toBe('08:00')
    expect(fmtHour(32)).toBe('08:00')
    expect(fmtHour(24)).toBe('00:00')
  })
  it('activeShifts：D E N 固定，其他班別有需求才出現', () => {
    expect(activeShifts(cfg)).toEqual(['D', 'E', 'N'])
    const c = defaultConfig()
    c.demand.D8 = 2
    expect(activeShifts(c)).toEqual(['D', 'E', 'N', 'D8'])
  })
})
