import type { Config } from './types'

/** 檢查「最後排班」格式（天數＋班別代碼或 off）；合法回傳空字串，否則回傳說明 */
export function validateLast(text: string, cfg: Config): string {
  const codes = [...cfg.shifts.map(s => s.code), 'C'].map(c => c.toUpperCase())
  const m = /^(\d{1,2})\s*([A-Za-z][A-Za-z0-9]*)$/.exec(text.trim())
  if (m) {
    const code = m[2].toUpperCase()
    if (Number(m[1]) >= 1 && (code === 'OFF' || codes.includes(code))) return ''
  }
  return '格式為「天數＋班別」，例如 2off、3D、1N8'
}
