import type { Nurse } from './types'

/** 顯示用名稱：姓名空白時用「N號」，避免訊息與班表出現空白 */
export const displayName = (n: Pick<Nurse, 'id' | 'name'>): string => n.name.trim() || `${n.id}號`
