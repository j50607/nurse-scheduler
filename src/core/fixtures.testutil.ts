import type { Nurse } from './types'
import { defaultNurses as realDefaultNurses } from './defaults'

/** 測試專用的示範姓名；正式程式的預設人員不含姓名 */
export const SAMPLE_NAMES = Array.from({ length: 22 }, (_, i) => `測試${i + 1}`)

/** 與正式預設相同，但帶有示範姓名，方便斷言訊息文字 */
export function defaultNurses(): Nurse[] {
  return realDefaultNurses().map((n, i) => ({ ...n, name: SAMPLE_NAMES[i] }))
}
