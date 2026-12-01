/** 班別代碼（如 D、E、N、D8），或 'off'（休）、'C'（行政班） */
export type Shift = string
/** 需要排人的班別代碼（cfg.shifts 內的 code） */
export type WorkShift = string
/** 常駐班別：班別代碼、'All'（全時段）或 'C'（行政班） */
export type Home = string

export interface ShiftDef {
  code: string
  name: string
  /** 自上班當日 00:00 起算的小時 */
  start: number
  /** 下班時間，夜班會大於 24（例如 32 = 隔日 08:00） */
  end: number
  bg: string
  fg: string
  builtin: boolean
}

export interface Nurse {
  id: number
  name: string
  title: string
  last: string
  role: 'Leader' | 'Staff'
  home: Home
  flex: boolean
  targetDays: number
  blocked: number[]
}

export interface Config {
  startDate: string
  holidays: number[]
  adminDays: number[]
  deputyIds: number[]
  headNurse: string
  /** 各班別每日所需人數（不分平日假日） */
  demand: Record<string, number>
  shifts: ShiftDef[]
  /** 相鄰兩天班別間最少休息小時（勞基法第 34 條預設 11） */
  minRestHours: number
  support: { dToE: number; eToN: number; nToE: number }
}

/** key 為護理師 id，陣列長度 28（第 1 至 28 天） */
export type Schedule = Record<number, Shift[]>

export const DAYS = 28
