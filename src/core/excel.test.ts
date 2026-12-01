import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { buildTemplate, parseBlockedDates, exportSchedule } from './excel'
import type { Schedule, Shift } from './types'

const rowsOf = (buf: ArrayBuffer) => {
  const wb = XLSX.read(buf, { type: 'array' })
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1 })
}

describe('excel', () => {
  it('範本含全部人員，解析後預約日期不變', () => {
    const nurses = defaultNurses()
    nurses[0].blocked = [5, 10]
    const r = parseBlockedDates(buildTemplate(nurses), defaultNurses())
    expect(r.warnings).toEqual([])
    expect(r.nurses[0].blocked).toEqual([5, 10])
    expect(r.nurses.length).toBe(22)
  })
  it('找不到編號或有無效日期時回報 warning 而不丟例外', () => {
    const ws = XLSX.utils.aoa_to_sheet([['編號', '姓名', '預約不上班日期'], [99, '不存在', '1'], [2, '測試2', '3, 40, x']])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'S')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const r = parseBlockedDates(buf, defaultNurses())
    expect(r.warnings.length).toBe(2)
    expect(r.nurses[1].blocked).toEqual([3])
  })
  it('匯出班表：第一列含 28 個日期欄與統計欄', () => {
    const s: Schedule = {}
    for (const n of defaultNurses()) s[n.id] = Array<Shift>(28).fill('off')
    s[1][0] = 'D'
    const rows = rowsOf(exportSchedule(s, defaultNurses(), defaultConfig()))
    const head = rows[0] as string[]
    expect(head.slice(0, 3)).toEqual(['姓名', '職稱', '最後排班'])
    expect(head[3]).toContain('12/01')
    expect(head.length).toBe(3 + 28 + 6)
    expect((rows[1] as string[])[3]).toBe('D')
    expect(rows.length).toBe(1 + 22)
  })
})
