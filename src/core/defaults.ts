import type { Config, Nurse, Home } from './types'
import { defaultShifts } from './shifts'

const NAMES = [
  '王麗華', '陳美玲', '李文傑', '林雅雯', '張志明', '吳佩珊', '黃國慶', '許瑋倫',
  '鄭智豪', '謝宜君', '郭家豪', '洪曉萍', '曾俊彥', '蔡欣怡', '楊凱翔', '簡郁婷',
  '羅啟明', '莊子萱', '潘偉銘', '蘇芳儀', '高敏慧', '馮柏翰',
]
const LEADERS = new Set([1, 2, 3, 12, 13, 14, 18, 19, 20])
const FLEX = new Set([1, 2, 13, 14, 18, 19])
const LAST: Record<number, string> = { 2: '1D', 6: '5D', 12: '1E', 18: '1N' }

function homeOf(id: number): Home {
  if (id <= 11) return 'D'
  if (id <= 17) return 'E'
  return 'N'
}

export function defaultNurses(): Nurse[] {
  return NAMES.map((name, i) => {
    const id = i + 1
    return {
      id,
      name,
      title: id === 1 ? '副護理長' : '護理師',
      last: LAST[id] ?? '2off',
      role: LEADERS.has(id) ? 'Leader' : 'Staff',
      home: homeOf(id),
      flex: FLEX.has(id),
      targetDays: 20,
      blocked: [],
    }
  })
}

export function defaultConfig(): Config {
  return {
    startDate: '2025-12-01',
    holidays: [],
    adminDays: [],
    deputyIds: [1],
    headNurse: '',
    demand: { D: 7, E: 4, N: 3, D8: 0, N8: 0, N12: 0, H9: 0 },
    shifts: defaultShifts(),
    minRestHours: 11,
    support: { dToE: 0, eToN: 0, nToE: 0 },
  }
}

/** 舊版存檔的人數是 { weekday, holiday, ... } 物件；統一轉成單一數字（取平日值） */
export function normalizeDemand(base: Config['demand'], saved: unknown): Config['demand'] {
  const out: Config['demand'] = { ...base }
  if (saved && typeof saved === 'object') {
    for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
      const n = typeof v === 'number' ? v : Number((v as { weekday?: number } | null)?.weekday)
      out[k] = Number.isFinite(n) && n >= 0 ? n : 0
    }
  }
  return out
}
