import type { Config, Nurse, Schedule, Shift } from './types'
import { DAYS } from './types'
import { shiftNeed } from './calendar'
import { restGap, shiftCodes } from './shifts'
import { displayName } from './nurse'

export type IssueKind = 'severe' | 'warning' | 'last' | 'pattern' | 'other'

export interface Issue {
  kind: IssueKind
  text: string
  nurseId?: number
  day?: number
}

export interface AuditReport {
  issues: Issue[]
  counts: Record<IssueKind, number>
  dailyCounts: Record<string, { actual: number; need: number }[]>
}

export const isWork = (s: Shift): boolean => s !== 'off'

/** 解析「最後排班」：如 5D 代表上期末已連續上班 5 天、最後一班為 D；2off 代表已休 2 天 */
export function parseLast(last: string): { worked: number; shift: string | null } {
  const m = /^(\d+)\s*([A-Za-z][A-Za-z0-9]*)$/.exec(last.trim())
  if (!m || m[2].toLowerCase() === 'off') return { worked: 0, shift: null }
  return { worked: Number(m[1]), shift: m[2].toUpperCase() }
}

/** 與常駐班別不同的班別（用於標示 D→E 這類花班） */
function crossLabel(n: Nurse, row: Shift[], codes: string[]): string {
  if (!codes.includes(n.home)) return ''
  const other = codes.find(s => s !== n.home && row.includes(s))
  return other ? ` (${n.home}→${other})` : ''
}

export function auditSchedule(s: Schedule, nurses: Nurse[], cfg: Config): AuditReport {
  const issues: Issue[] = []
  const codes = shiftCodes(cfg)
  const add = (kind: IssueKind, text: string, nurseId?: number, day?: number) => issues.push({ kind, text, nurseId, day })

  for (const n of nurses) {
    const row = s[n.id]
    if (!row) continue
    const { worked: carry, shift: lastShift } = parseLast(n.last)

    // 預約不上班日
    for (const d of n.blocked) {
      if (d >= 1 && d <= DAYS && isWork(row[d - 1])) add('severe', `${displayName(n)} 第${d}天為預約不上班日，卻被排班`, n.id, d)
    }

    // 連續上班
    let run = 0
    for (let d = 1; d <= DAYS + 1; d++) {
      const working = d <= DAYS && isWork(row[d - 1])
      if (working) {
        run++
        continue
      }
      if (run > 0) {
        const startsAtOne = d - run === 1
        const total = run + (startsAtOne ? carry : 0)
        const endDay = d - 1
        if (startsAtOne && carry > 0 && total >= 6) {
          add('last', `${displayName(n)} 最後排班${n.last}，第1天需休息`, n.id, 1)
        } else if (total >= 6) {
          add('severe', `${displayName(n)} 第${endDay}天連續上班${total}天`, n.id, endDay)
        } else if (total === 5) {
          add('warning', `${displayName(n)} 第${endDay}天連續上班5天`, n.id, endDay)
        }
      }
      run = 0
    }

    // 一天上班一天休息：上-休-上-休-上 視為一處，不重疊
    let places = 0
    for (let i = 0; i + 4 < DAYS; ) {
      const w = [0, 1, 2, 3, 4].map(k => isWork(row[i + k]))
      if (w[0] && !w[1] && w[2] && !w[3] && w[4]) {
        places++
        i += 5
      } else i++
    }
    if (places > 0) {
      add('pattern', `${displayName(n)}${crossLabel(n, row, codes)} 有${places}處「一天上班一天休息」模式 (建議使用「逐日優先調整」功能優化)`, n.id)
    }

    // 休息時間：相鄰兩天班別間隔需達最小休息時數（勞基法第 34 條）
    if (lastShift && isWork(row[0])) {
      const g = restGap(cfg, lastShift, row[0])
      if (g !== null && g < cfg.minRestHours) {
        add('last', `${displayName(n)} 最後排班${n.last}，第1天${row[0]}班休息僅${Math.max(0, g)}小時（至少需${cfg.minRestHours}小時）`, n.id, 1)
      }
    }
    for (let d = 1; d < DAYS; d++) {
      if (!isWork(row[d - 1]) || !isWork(row[d])) continue
      const g = restGap(cfg, row[d - 1], row[d])
      if (g !== null && g < cfg.minRestHours) {
        add('severe', `${displayName(n)} 第${d}天${row[d - 1]}班接第${d + 1}天${row[d]}班，休息僅${Math.max(0, g)}小時（至少需${cfg.minRestHours}小時）`, n.id, d)
      }
    }

    // 天數與目標
    const worked = row.filter(isWork).length
    const diff = Math.abs(worked - n.targetDays)
    if (diff > 0 && n.home !== 'C') {
      add('other', `${displayName(n)} 工作${worked}天，與目標${n.targetDays}天相差${diff}天`, n.id)
    }
  }

  // 每日各班人數
  const dailyCounts: AuditReport['dailyCounts'] = {}
  for (const c of codes) dailyCounts[c] = []
  for (let d = 1; d <= DAYS; d++) {
    for (const sh of codes) {
      const need = shiftNeed(cfg, sh)
      const on = nurses.filter(n => s[n.id]?.[d - 1] === sh)
      dailyCounts[sh].push({ actual: on.length, need })
      if (on.length !== need) add('other', `第${d}天${sh}班有${on.length}人，需求為${need}人`, undefined, d)
    }
  }

  const counts: Record<IssueKind, number> = { severe: 0, warning: 0, last: 0, pattern: 0, other: 0 }
  for (const i of issues) counts[i.kind]++
  return { issues, counts, dailyCounts }
}
