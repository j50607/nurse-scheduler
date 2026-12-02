import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from './state'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

describe('store', () => {
  let storage: ReturnType<typeof memory>
  beforeEach(() => {
    storage = memory()
  })
  it('預設在輸入頁，載入預設 22 人', () => {
    const s = createStore(storage)
    expect(s.page.value).toBe('input')
    expect(s.nurses.length).toBe(22)
  })
  it('saveLocal 後 loadLocal 還原', () => {
    const a = createStore(storage)
    a.nurses[0].name = '測試人員'
    a.saveLocal()
    const b = createStore(storage)
    b.loadLocal()
    expect(b.nurses[0].name).toBe('測試人員')
  })
  it('clearAll 回到預設資料', () => {
    const s = createStore(storage)
    s.nurses[0].name = '改過'
    s.saveLocal()
    s.clearAll()
    expect(s.nurses[0].name).toBe('')
    expect(storage.getItem('nurse-scheduler:v1')).toBeNull()
  })
  it('addNurse / removeLast', () => {
    const s = createStore(storage)
    s.addNurse()
    expect(s.nurses.length).toBe(23)
    expect(s.nurses[22].id).toBe(23)
    s.removeLast()
    s.removeLast()
    expect(s.nurses.length).toBe(21)
  })
  it('批量姓名會依序填入並跳過空白', () => {
    const s = createStore(storage)
    s.fillNames('甲, 乙，，丙')
    expect(s.nurses.slice(0, 3).map(n => n.name)).toEqual(['甲', '乙', '丙'])
  })
})

import { defaultConfig } from './core/defaults'
import { defaultNurses } from './core/fixtures.testutil'
import { createRecord } from './core/history'
import type { Schedule, Shift } from './core/types'

describe('applySnapshot（載入歷史班表）', () => {
  it('還原人員、設定與班表，重算稽核並切到班表頁', () => {
    const nurses = defaultNurses()
    nurses[0].name = '歷史中的人'
    const cfg = defaultConfig()
    cfg.minRestHours = 9
    const schedule: Schedule = {}
    for (const n of nurses) schedule[n.id] = Array<Shift>(28).fill('off')
    schedule[1][0] = 'D'
    const r = createRecord('舊班表', nurses, cfg, schedule)

    const s = createStore(memory())
    s.nurses[0].name = '目前的人'
    s.applySnapshot(r)
    expect(s.nurses[0].name).toBe('歷史中的人')
    expect(s.cfg.minRestHours).toBe(9)
    expect(s.schedule.value?.[1][0]).toBe('D')
    expect(s.report.value).not.toBeNull()
    expect(s.page.value).toBe('schedule')
    expect(s.step1Done.value).toBe(true)
    // 載入後再改目前資料，不應回頭影響已存的快照
    s.nurses[0].name = '又改了'
    expect(r.nurses[0].name).toBe('歷史中的人')
  })
})

describe('舊版存檔相容（平日／假日人數、Leader 人數）', () => {
  const oldCfg = () => {
    const c = defaultConfig() as unknown as Record<string, unknown>
    c.demand = { D: { weekday: 7, weekdayLeader: 1, holiday: 6, holidayLeader: 1 }, E: { weekday: 4, holiday: 4 } }
    return c
  }
  it('loadLocal 把物件格式的人數轉成單一數字（取平日值）', () => {
    const st = memory()
    st.setItem('nurse-scheduler:v1', JSON.stringify({ nurses: defaultNurses(), cfg: oldCfg() }))
    const s = createStore(st)
    s.loadLocal()
    expect(s.cfg.demand.D).toBe(7)
    expect(s.cfg.demand.E).toBe(4)
    expect(s.cfg.demand.N).toBe(3) // 舊檔沒有的班別用預設
  })
  it('applySnapshot 載入舊格式歷史班表也能轉換', () => {
    const schedule: Schedule = {}
    for (const n of defaultNurses()) schedule[n.id] = Array<Shift>(28).fill('off')
    const r = createRecord('舊', defaultNurses(), defaultConfig(), schedule)
    ;(r.cfg as unknown as Record<string, unknown>).demand = (oldCfg() as { demand: unknown }).demand
    const s = createStore(memory())
    s.applySnapshot(r)
    expect(s.cfg.demand.D).toBe(7)
    expect(s.report.value).not.toBeNull()
  })
})

describe('復原移除與姓名長度', () => {
  it('removeLast 之後可以 undoRemove 還原同一位', () => {
    const s = createStore(memory())
    s.nurses[21].name = '最後一位'
    s.removeLast()
    expect(s.nurses.length).toBe(21)
    expect(s.undoRemove()).toBe(true)
    expect(s.nurses.length).toBe(22)
    expect(s.nurses[21].name).toBe('最後一位')
    expect(s.undoRemove()).toBe(false) // 只能復原一次
  })
  it('名單為空時 removeLast 不出錯', () => {
    const s = createStore(memory())
    s.nurses.splice(0, s.nurses.length)
    expect(() => s.removeLast()).not.toThrow()
    expect(s.undoRemove()).toBe(false)
  })
  it('批量輸入的姓名超過 30 字會被截斷', () => {
    const s = createStore(memory())
    s.fillNames('a'.repeat(50))
    expect(s.nurses[0].name.length).toBe(30)
  })
})
