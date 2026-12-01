import { describe, it, expect } from 'vitest'
import { defaultConfig } from './defaults'
import { defaultNurses } from './fixtures.testutil'
import { auditSchedule } from './audit'
import { createRecord, MemoryRepo, serializeBackup, parseBackup, importRecords } from './history'
import type { Schedule, Shift } from './types'

const sched = (): Schedule => {
  const s: Schedule = {}
  for (const n of defaultNurses()) s[n.id] = Array<Shift>(28).fill('off')
  s[4][0] = 'E'
  s[4][1] = 'D' // 休息不足 → 嚴重違規
  return s
}
const rec = (title = '測試', now = new Date('2026-01-05T10:00:00Z'), id = 'a') =>
  createRecord(title, defaultNurses(), defaultConfig(), sched(), now, () => id)

describe('createRecord', () => {
  it('存成快照：之後修改原資料不影響紀錄', () => {
    const nurses = defaultNurses()
    const s = sched()
    const r = createRecord('快照', nurses, defaultConfig(), s, new Date(), () => 'x')
    nurses[0].name = '被改掉'
    s[4][0] = 'N'
    expect(r.nurses[0].name).toBe('測試1')
    expect(r.schedule[4][0]).toBe('E')
  })
  it('摘要與稽核結果一致，並記錄期間與儲存時間', () => {
    const r = rec()
    const a = auditSchedule(sched(), defaultNurses(), defaultConfig())
    expect(r.summary).toEqual({ severe: a.counts.severe, warning: a.counts.warning, last: a.counts.last, pattern: a.counts.pattern, other: a.counts.other })
    expect(r.summary.severe).toBeGreaterThan(0)
    expect(r.startDate).toBe('2025-12-01')
    expect(r.savedAt).toBe('2026-01-05T10:00:00.000Z')
  })
  it('名稱空白時用「期間 四週班表」', () => {
    expect(rec('   ').title).toBe('2025-12-01 四週班表')
  })
})

describe('MemoryRepo', () => {
  it('list 依儲存時間由新到舊；同 id 覆蓋；可刪除', async () => {
    const repo = new MemoryRepo()
    await repo.put(rec('舊', new Date('2026-01-01T00:00:00Z'), 'old'))
    await repo.put(rec('新', new Date('2026-02-01T00:00:00Z'), 'new'))
    expect((await repo.list()).map(r => r.id)).toEqual(['new', 'old'])
    await repo.put(rec('新改名', new Date('2026-02-01T00:00:00Z'), 'new'))
    expect((await repo.list()).length).toBe(2)
    expect((await repo.get('new'))?.title).toBe('新改名')
    await repo.remove('old')
    expect((await repo.list()).map(r => r.id)).toEqual(['new'])
  })
})

describe('備份匯出入', () => {
  it('匯出後可完整匯入', () => {
    const r = parseBackup(serializeBackup([rec('A'), rec('B', undefined, 'b')]))
    expect(r.error).toBeUndefined()
    expect(r.records.map(x => x.title)).toEqual(['A', 'B'])
  })
  it('壞檔案回傳錯誤訊息而不丟例外', () => {
    expect(parseBackup('not json').error).toBeTruthy()
    expect(parseBackup('{"app":"other","version":1,"records":[]}').error).toBeTruthy()
    expect(parseBackup(JSON.stringify({ app: 'nurse-scheduler', version: 1, records: [{ id: 'x', title: 't', schedule: { 1: ['D'] } }] })).error).toBeTruthy()
    expect(parseBackup('{"app":"nurse-scheduler","version":99,"records":[]}').error).toBeTruthy()
  })
  it('importRecords 同 id 覆蓋並回傳筆數', async () => {
    const repo = new MemoryRepo()
    await repo.put(rec('原本', undefined, 'same'))
    const n = await importRecords(repo, [rec('匯入', undefined, 'same'), rec('另一筆', undefined, 'other')])
    expect(n).toBe(2)
    expect((await repo.list()).length).toBe(2)
    expect((await repo.get('same'))?.title).toBe('匯入')
  })
})
