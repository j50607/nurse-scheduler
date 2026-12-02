import { describe, it, expect } from 'vitest'
import { makeLabeler } from './nurse'
import type { Nurse } from './types'

const n = (id: number, name: string): Nurse => ({ id, name, title: '', last: '2off', role: 'Staff', home: 'D', flex: false, targetDays: 18, blocked: [] })

describe('makeLabeler', () => {
  it('姓名不重複時直接用姓名', () => {
    const label = makeLabeler([n(1, '小美'), n(2, '小華')])
    expect(label(n(1, '小美'))).toBe('小美')
  })
  it('同名同姓時加上編號以區分', () => {
    const list = [n(1, '陳怡君'), n(2, '王小明'), n(3, '陳怡君')]
    const label = makeLabeler(list)
    expect(label(list[0])).toBe('陳怡君(1號)')
    expect(label(list[2])).toBe('陳怡君(3號)')
    expect(label(list[1])).toBe('王小明')
  })
  it('空白或全是空白字元時顯示「N號」，兩個空白姓名不算同名', () => {
    const list = [n(4, ''), n(5, '   ')]
    const label = makeLabeler(list)
    expect(label(list[0])).toBe('4號')
    expect(label(list[1])).toBe('5號')
  })
})
