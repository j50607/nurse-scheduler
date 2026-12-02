import * as XLSX from 'xlsx'
import type { Config, Nurse, Schedule } from './types'
import { DAYS } from './types'
import { dateOf, isHoliday, parseDayList } from './calendar'
import { isWork } from './audit'
import { makeLabeler } from './nurse'
import { activeShifts, shiftDef } from './shifts'

const WD = ['日', '一', '二', '三', '四', '五', '六']

function toBuffer(wb: XLSX.WorkBook): ArrayBuffer {
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

export function buildTemplate(nurses: Nurse[]): ArrayBuffer {
  const rows: (string | number)[][] = [['編號', '姓名', '預約不上班日期']]
  for (const n of nurses) rows.push([n.id, n.name, n.blocked.join(', ')])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '預約不上班日期')
  return toBuffer(wb)
}

export function parseBlockedDates(buf: ArrayBuffer, nurses: Nurse[]): { nurses: Nurse[]; warnings: string[] } {
  const warnings: string[] = []
  const out = nurses.map(n => ({ ...n, blocked: [...n.blocked] }))
  const label = makeLabeler(out)
  const wb = XLSX.read(buf, { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const rows = sheet ? XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 }) : []
  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    if (!r || r[0] === undefined || r[0] === '') return
    const n = out.find(x => x.id === Number(r[0]))
    if (!n) {
      warnings.push(`第${line}列：找不到編號 ${r[0]}，已略過`)
      return
    }
    const parsed = parseDayList(String(r[2] ?? ''))
    n.blocked = parsed.days
    if (parsed.invalid.length) warnings.push(`第${line}列（${label(n)}）：已忽略無效日期 ${parsed.invalid.join('、')}`)
  })
  return { nurses: out, warnings }
}

export function exportSchedule(s: Schedule, nurses: Nurse[], cfg: Config): ArrayBuffer {
  const head: string[] = ['姓名', '職稱', '最後排班']
  for (let d = 1; d <= DAYS; d++) {
    const dt = dateOf(cfg, d)
    head.push(`${d} (${WD[dt.getDay()]} ${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')})`)
  }
  const act = activeShifts(cfg, s)
  for (const c of act) head.push(['D', 'E', 'N'].includes(c) ? `${shiftDef(cfg, c)?.name ?? c}天數` : `${c}天數`)
  head.push('總天數', '目標天數', '假日off天數')
  const rows: (string | number)[][] = [head]
  const label = makeLabeler(nurses)
  for (const n of nurses) {
    const row = s[n.id] ?? []
    const cnt = (x: string) => row.filter(c => c === x).length
    const holOff = row.filter((c, i) => c === 'off' && isHoliday(cfg, i + 1)).length
    rows.push([label(n), n.title, n.last, ...row, ...act.map(cnt), row.filter(isWork).length, n.targetDays, holOff])
  }
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '班表')
  return toBuffer(wb)
}

/** 在瀏覽器觸發下載 */
export function download(buf: ArrayBuffer, filename: string): void {
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
