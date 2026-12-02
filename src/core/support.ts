import type { Config, Nurse, WorkShift } from './types'
import { DAYS } from './types'
import { shiftNeed } from './calendar'
import { makeLabeler } from './nurse'

export interface SupportAssignment {
  nurseId: number
  from: 'D' | 'E' | 'N'
  to: 'E' | 'N'
  days: number
  startDay: number
}

const FIRST_DAY = 3
const LAST_DAY = DAYS - 2
const MAX_BLOCK = LAST_DAY - FIRST_DAY + 1

function supplyAndDemand(nurses: Nurse[], cfg: Config): Record<WorkShift, number> {
  const supply = { D: 0, E: 0, N: 0 }
  const demand = { D: 0, E: 0, N: 0 }
  for (const n of nurses) if (n.home === 'D' || n.home === 'E' || n.home === 'N') supply[n.home] += n.targetDays
  for (const s of ['D', 'E', 'N'] as const) demand[s] = shiftNeed(cfg, s) * DAYS
  return { D: supply.D - demand.D, E: supply.E - demand.E, N: supply.N - demand.N }
}

/** 依 D→E→N 層層傳遞；各班 balance = 供給（常駐者目標天數合計）− 需求 */
export function analyzeSupport(nurses: Nurse[], cfg: Config) {
  const balance = supplyAndDemand(nurses, cfg)
  const dToE = Math.max(0, balance.D)
  const eAvail = balance.E + dToE
  const eToN = Math.max(0, eAvail)
  const nToE = eAvail < 0 ? Math.max(0, Math.min(balance.N, -eAvail)) : 0
  return { dToE, eToN, nToE, shiftBalance: balance }
}

function allocate(nurses: Nurse[], from: 'D' | 'E' | 'N', to: 'E' | 'N', total: number): SupportAssignment[] {
  const out: SupportAssignment[] = []
  let left = total
  for (const n of nurses.filter(x => x.flex && x.home === from)) {
    if (left <= 0) break
    const days = Math.min(MAX_BLOCK, left)
    out.push({ nurseId: n.id, from, to, days, startDay: FIRST_DAY })
    left -= days
  }
  return out
}

export function buildStep1(nurses: Nurse[], cfg: Config): { assignments: SupportAssignment[]; message: string } {
  const assignments = [
    ...allocate(nurses, 'D', 'E', cfg.support.dToE),
    ...allocate(nurses, 'E', 'N', cfg.support.eToN),
    ...allocate(nurses, 'N', 'E', cfg.support.nToE),
  ]
  const wanted = cfg.support.dToE + cfg.support.eToN + cfg.support.nToE
  if (!assignments.length) {
    return { assignments, message: wanted ? '無支援人力：沒有可花班人員可承擔支援天數' : '無支援人力：不需要支援' }
  }
  const label = makeLabeler(nurses)
  const lines = assignments.map(a => {
    const nm = label(nurses.find(n => n.id === a.nurseId)!)
    return `${nm} ${a.from}→${a.to} 支援 ${a.days} 天（從第${a.startDay}天開始連續安排，避開前2天和最後2天）`
  })
  return { assignments, message: `四周班表第一步完成！\n${lines.join('\n')}\n請按「自動排班」生成完整班表。` }
}
