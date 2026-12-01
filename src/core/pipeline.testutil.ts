import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { calcStats, autoFillTargets } from './stats'
import { analyzeSupport, buildStep1 } from './support'
import type { Config, Nurse } from './types'

/** 依原站流程準備：自動帶入目標天數 → 分析人天數 → 第一步 */
export function prepared(mutate?: (n: Nurse[], c: Config) => void) {
  let nurses = defaultNurses()
  const cfg = defaultConfig()
  mutate?.(nurses, cfg)
  nurses = autoFillTargets(nurses, calcStats(nurses, cfg))
  const a = analyzeSupport(nurses, cfg)
  cfg.support = { dToE: a.dToE, eToN: a.eToN, nToE: a.nToE }
  const { assignments } = buildStep1(nurses, cfg)
  return { nurses, cfg, assignments }
}
