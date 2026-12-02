import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { validateLast } from './validate'

describe('validateLast（最後排班格式）', () => {
  const cfg = defaultConfig()
  it('合法格式：天數加班別代碼或 off', () => {
    for (const ok of ['2off', '3D', '1E', '5N', '1N8', '1c', '2OFF', '10D']) expect(validateLast(ok, cfg)).toBe('')
  })
  it('不合法時回傳說明文字', () => {
    for (const bad of ['abc', '', 'D3', '0D', '3X9', '100D']) expect(validateLast(bad, cfg)).toContain('例如')
  })
  it('自訂班別代碼也算合法', () => {
    const c = defaultConfig()
    c.shifts.push({ code: 'K12', name: '自訂', start: 7, end: 19, bg: '#eee', fg: '#333', builtin: false })
    expect(validateLast('2K12', c)).toBe('')
  })
})
