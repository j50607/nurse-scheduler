import type { Nurse } from './types'

/** 姓名長度上限（找不到後端限制，採實務上足夠的 30 字，可容納長外文姓名） */
export const NAME_MAX = 30

/** 顯示用名稱：姓名空白時用「N號」，避免訊息與班表出現空白 */
export const displayName = (n: Pick<Nurse, 'id' | 'name'>): string => n.name.trim() || `${n.id}號`

/**
 * 稽核與匯出用的標籤：姓名重複時加上編號以區分（台灣同名同姓很常見），
 * 空白姓名顯示「N號」。
 */
export function makeLabeler(nurses: Pick<Nurse, 'id' | 'name'>[]): (n: Pick<Nurse, 'id' | 'name'>) => string {
  const count = new Map<string, number>()
  for (const n of nurses) {
    const t = n.name.trim()
    if (t) count.set(t, (count.get(t) ?? 0) + 1)
  }
  return n => {
    const t = n.name.trim()
    if (!t) return `${n.id}號`
    return (count.get(t) ?? 0) > 1 ? `${t}(${n.id}號)` : t
  }
}
