# 護理排班系統復刻版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 Vue 3 + Vite 復刻「護理排班系統 V8.3」的 14 步流程，並在第二步後加入交換修補。

**Architecture:** 排班核心是不依賴 Vue 的純 TypeScript 模組（stats / support / generate / repair / audit），由兩個 Vue 畫面（輸入頁、班表頁）呼叫。狀態用 `reactive` 加 localStorage。Excel 用 SheetJS。

**Tech Stack:** Vue 3、Vite、TypeScript、Vitest、xlsx（SheetJS）。

**Spec:** `docs/superpowers/specs/2026-12-01-nurse-scheduler-design.md`

## Global Constraints

- 元件一律用 `defineComponent({ setup() {...} })`，禁用 `<script setup>`。
- 介面與訊息全為繁體中文，文字沿用設計文件第 3 節。
- 四週固定 28 天，日編號 1–28；班別代碼 `D` `E` `N` `off` `C`。
- 預設 22 人資料、預設需求 7/1/6/1、4/1/4/1、3/1/3/1、四周天數 20、預設期間 2025-12-01 至 2025-12-28。
- 不含授權碼與試用限制；不複製原站原始碼。
- 本專案目前不是 git repo，且使用者未要求 commit，因此計畫中沒有 commit 步驟。

## Review Focus

- 輸入 0 位可花班人員時，第一步不當機，回報「無支援人力」。
- 國定假日編號超出 1–28 或非數字，忽略並提示，不丟例外。
- 預約不上班日期與最後排班衝突時，預約優先，稽核標示。
- 人力少於需求（無解）時，修補在迭代上限內停止，並列出未達成項目，不無限迴圈。
- 手動交換同一人同一格、或交換會造成嚴重違規時，拒絕並說明原因。

---

### Task 1: 專案骨架、型別與預設資料

**Files:**
- Create: `package.json`、`vite.config.ts`、`index.html`、`src/main.ts`、`src/App.vue`
- Create: `src/core/types.ts`、`src/core/defaults.ts`
- Test: `src/core/defaults.test.ts`

**Interfaces:**
- Produces（`types.ts`）：
  - `type Shift = 'D' | 'E' | 'N' | 'off' | 'C'`
  - `interface Nurse { id: number; name: string; title: string; last: string; role: 'Leader' | 'Staff'; home: 'D' | 'E' | 'N' | 'All' | 'C'; flex: boolean; targetDays: number; blocked: number[] }`
  - `interface Demand { weekday: number; weekdayLeader: number; holiday: number; holidayLeader: number }`
  - `interface Config { startDate: string; holidays: number[]; adminDays: number[]; deputyIds: number[]; headNurse: string; demand: Record<'D' | 'E' | 'N', Demand>; support: { dToE: number; eToN: number; nToE: number } }`
  - `type Schedule = Record<number, Shift[]>`（key 為護理師 id，陣列長 28）
- Produces（`defaults.ts`）：`defaultNurses(): Nurse[]`、`defaultConfig(): Config`

- [ ] **Step 1:** 寫失敗測試 `defaults.test.ts`：`defaultNurses().length === 22`；第 1 人 `name='測試1'`、`title='副護理長'`、`flex=true`；第 6 人 `last='5D'`；每人 `targetDays===20`；`defaultConfig().demand.D` 等於 `{weekday:7,weekdayLeader:1,holiday:6,holidayLeader:1}`。
- [ ] **Step 2:** 用 `npm create vite@latest . -- --template vue-ts` 建立骨架，加入 `vitest`、`xlsx`；`package.json` 加 `"test": "vitest run"`。執行 `npm test`，預期因 `defaults` 不存在而失敗。
- [ ] **Step 3:** 實作 `types.ts` 與 `defaults.ts`。22 人姓名與設定依原站預填：1–11 常駐 D、12–17 常駐 E、18–22 常駐 N；Leader 為 1、2、3、12、13、14、18、19、20；Flexible 為 1、2、13、14、18、19；最後排班除 2 號 `1D`、6 號 `5D`、12 號 `1E`、18 號 `1N` 外皆 `2off`。
- [ ] **Step 4:** `npm test`，預期全部通過。

### Task 2: 天數統計 `stats.ts`

**Files:**
- Create: `src/core/stats.ts`、`src/core/calendar.ts`
- Test: `src/core/stats.test.ts`

**Interfaces:**
- Consumes: Task 1 型別與預設。
- Produces:
  - `calendar.ts`：`parseDayList(text: string): { days: number[]; invalid: string[] }`；`weekdayOf(cfg: Config, day: number): number`（0=週日）；`isHoliday(cfg: Config, day: number): boolean`（週日或在 `cfg.holidays`）；`dailyNeed(cfg: Config, day: number, shift: 'D'|'E'|'N'): { total: number; leader: number }`
  - `stats.ts`：`calcStats(nurses: Nurse[], cfg: Config): { totalNurses: number; adminDays: number; totalPersonDays: number; average: number; base: number; reducible: number; highCount: number; lowCount: number; lowDays: number }`；`autoFillTargets(nurses: Nurse[], stats): Nurse[]`

- [ ] **Step 1:** 測試以預設資料斷言：`totalPersonDays=388`、`average` 四捨五入到 2 位為 `17.64`、`base=18`、`reducible=8`、`highCount=14`、`lowCount=8`、`lowDays=17`；`parseDayList('1, 2, 40, x')` 回傳 `days=[1,2]`、`invalid=['40','x']`；`isHoliday` 對 12/7（第 7 天）為 true。
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 實作。總人天 = 28 天各班 `dailyNeed.total` 加總；`base = ceil(average)`；`reducible = totalNurses*base - totalPersonDays`；行政班總天數從總人天扣除。`autoFillTargets` 把前 `highCount` 位設為 `base`，其餘設為 `base-1`，Leader 優先拿到較高天數。
- [ ] **Step 4:** 執行，預期通過。

### Task 3: 支援人力分析與第一步 `support.ts`

**Files:**
- Create: `src/core/support.ts`
- Test: `src/core/support.test.ts`

**Interfaces:**
- Consumes: `dailyNeed`、`Nurse`、`Config`。
- Produces:
  - `analyzeSupport(nurses: Nurse[], cfg: Config): { dToE: number; eToN: number; nToE: number; shiftBalance: Record<'D'|'E'|'N', number> }`
  - `interface SupportAssignment { nurseId: number; from: 'D'|'E'; to: 'E'|'N'; days: number; startDay: number }`
  - `buildStep1(nurses: Nurse[], cfg: Config): { assignments: SupportAssignment[]; message: string }`

- [ ] **Step 1:** 測試（目標天數皆為 20）：`analyzeSupport(...)` 得 `dToE=28`、`eToN=36`、`nToE=0`。`buildStep1` 的每筆指派都滿足 `startDay>=3` 且 `startDay+days-1<=26`（單人最多 24 天，超過就拆給下一位可花班者）；`from='D'` 的指派天數合計為 28、`from='E'` 的合計為 36。無可花班者時 `assignments` 為空，`message` 為「無支援人力」。
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** `analyzeSupport` 依 D→E→N 層層傳遞：`dToE = max(0, D供給 − D需求)`；`E可用 = E供給 + dToE`；`eToN = max(0, E可用 − E需求)`；`nToE` 只在 E 仍不足時 = `max(0, min(N過剩, E需求 − E可用))`。供給 = 常駐該班者的 `targetDays` 總和。`buildStep1`：由 `flex=true` 且常駐該班的人承擔，每人最多 22 天（第 3–26 天），不足再換下一位可花班者；無可花班者時回傳空指派與訊息「無支援人力」。
- [ ] **Step 4:** 執行，預期通過。

### Task 4: 稽核 `audit.ts`

**Files:**
- Create: `src/core/audit.ts`
- Test: `src/core/audit.test.ts`

**Interfaces:**
- Consumes: `Schedule`、`Nurse`、`Config`、`dailyNeed`。
- Produces:
  - `interface Issue { kind: 'severe'|'warning'|'last'|'pattern'|'other'; text: string; nurseId?: number; day?: number }`
  - `interface AuditReport { issues: Issue[]; counts: Record<Issue['kind'], number>; dailyCounts: Record<'D'|'E'|'N', { actual: number; need: number }[]> }`
  - `auditSchedule(s: Schedule, nurses: Nurse[], cfg: Config): AuditReport`

- [ ] **Step 1:** 用手工小班表測試，斷言訊息字串與原站一致：
  - 連續上班：`'測試1 第17天連續上班5天'`（warning）；連續 6 天以上為 severe。
  - 模式：`'測試1 (D→E) 有3處「一天上班一天休息」模式 (建議使用「逐日優先調整」功能優化)'`（pattern）。
  - 其他：`'第5天D班缺少1位Leader'`、`'第1天N班有4人，需求為3人'`、`'測試5 工作18天，與目標20天相差2天'`。
  - 預約不上班日有排班 → severe。
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 實作 `auditSchedule`：逐人掃連續上班、「班-休-班」模式、與目標天數差；逐日逐班比對人數與 Leader；最後排班規則（`5D` 之類已滿連續上限者第 1 天須為 off，否則 `last`）。
- [ ] **Step 4:** 執行，預期通過。

### Task 5: 貪婪初排與交換修補 `generate.ts` / `repair.ts`

**Files:**
- Create: `src/core/generate.ts`、`src/core/repair.ts`、`src/core/rng.ts`
- Test: `src/core/generate.test.ts`、`src/core/repair.test.ts`

**Interfaces:**
- Consumes: `buildStep1` 的 `SupportAssignment[]`、`auditSchedule`。
- Produces:
  - `generateSchedule(nurses: Nurse[], cfg: Config, assignments: SupportAssignment[]): Schedule`
  - `repairSchedule(s: Schedule, nurses: Nurse[], cfg: Config, opts?: { maxIter?: number; seed?: number }): { schedule: Schedule; remaining: Issue[] }`（預設 `maxIter=5000`，使用 `rng.ts` 的可播種亂數以利測試重現）

- [ ] **Step 1:** `generate.test.ts`：預設資料下，每人排班天數不超過 `targetDays`；預約不上班與行政班日為 off／C；支援指派內的日期顯示支援班別。`repair.test.ts`：預設資料（固定 seed）修補後 `auditSchedule` 的 `severe` 為 0、天數差異為 0、Leader 缺人為 0、各班人數與需求相同（修補目標，對應反目標）。無解情境（需求遠大於人力）必須在 `maxIter` 內結束且 `remaining` 非空。
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** `generateSchedule`：逐日逐班（D→E→N）先填 Leader 再填 Staff；選人優先序為「天數缺口大、連續天數少、非預約不上班」；套用支援指派。`repairSchedule`：評分函式 = 嚴重違規×1000 + 人數差×10 + Leader 缺×10 + 天數差×5 + 連續 5 天×1 + 休班模式×1；每輪隨機挑兩格（同日不同人或同人不同日）嘗試交換，變好才保留；零分或達 `maxIter` 停止。
- [ ] **Step 4:** 執行，預期通過。

### Task 6: 手動調整交換 `swap.ts`

**Files:**
- Create: `src/core/swap.ts`
- Test: `src/core/swap.test.ts`

**Interfaces:**
- Consumes: `auditSchedule`。
- Produces: `trySwap(s: Schedule, nurses: Nurse[], cfg: Config, a: { nurseId: number; day: number }, b: { nurseId: number; day: number }): { ok: boolean; schedule: Schedule; reason?: string; report: AuditReport }`

- [ ] **Step 1:** 測試：同一格交換 → `ok=false`；交換後出現嚴重違規 → `ok=false` 且 `schedule` 為原物件的未變動副本；合法交換 → `ok=true` 且兩格班別互換。
- [ ] **Step 2:** 執行，預期失敗。
- [ ] **Step 3:** 實作：複製、交換、重跑稽核，嚴重違規數增加即拒絕並附 `reason`。
- [ ] **Step 4:** 執行，預期通過。

### Task 7: 輸入頁

**Files:**
- Create: `src/state.ts`、`src/components/InputPage.vue`、`src/components/NurseTable.vue`、`src/components/DemandTable.vue`、`src/components/SupportPanel.vue`、`src/components/GuidePanel.vue`
- Modify: `src/App.vue`
- Test: `src/state.test.ts`

**Interfaces:**
- Consumes: Task 1–3 的核心函式。
- Produces（`state.ts`）：`useStore()` 回傳 `{ nurses, cfg, stats, schedule, report, page: 'input'|'schedule', saveLocal(): void, loadLocal(): void, clearAll(): void }`，皆為 `reactive`／`ref`。

- [ ] **Step 1:** `state.test.ts`：`clearAll()` 後回到預設資料；`saveLocal()` 後 `loadLocal()` 還原；`page` 預設 `'input'`。
- [ ] **Step 2:** 執行，預期失敗；實作 `state.ts`。
- [ ] **Step 3:** 依設計文件 3.1 做畫面：操作指南 14 步、基本設定、批量姓名（`填入姓名欄位`／`填入預設姓名`／`填入預設職稱`）、需求表、統計區與按鈕（`計算上班天數統計`、`📝 自動帶入目標天數`）、人力表（新增／移除最後一位）、支援分配（`分析人天數分配`）、`四周班表第一步`、`🗑️ 清除所有資料（重新開始）`。所有元件用 `defineComponent({ setup() {} })`。
- [ ] **Step 4:** `npm test` 通過後，執行 `npm run dev`，肉眼比對與原站截圖一致（預設資料點統計應顯示 388／17.64／18／8；分析後顯示 28、36、0）。

### Task 8: 班表頁與手動調整

**Files:**
- Create: `src/components/SchedulePage.vue`、`src/components/ScheduleGrid.vue`、`src/components/AuditPanel.vue`
- Modify: `src/App.vue`

**Interfaces:**
- Consumes: `generateSchedule`、`repairSchedule`、`auditSchedule`、`trySwap`、`useStore()`。

- [ ] **Step 1:** 畫面依設計文件 3.5／3.6：表頭含日期與星期、白／小夜／大夜天數、總天數、目標天數、假日 off 天數、評估；底部每日各班「實際／需求」；按鈕 `生成完整班表（第二步）`、`檢查班表`、`匯出 Excel`、`返回輸入`、`手動調整模式`。
- [ ] **Step 2:** 第二步流程：`generateSchedule` → `repairSchedule` → 顯示稽核。稽核面板分「嚴重違規／警告／最後排班規則違規／排班模式不佳／其他」。
- [ ] **Step 3:** 手動模式：點兩格呼叫 `trySwap`，拒絕時顯示 `reason`。
- [ ] **Step 4:** 執行 `npm run dev`，用預設資料走完整流程，確認稽核的嚴重違規、缺天、人數不符與 Leader 缺人皆為 0。

### Task 9: Excel 匯入與匯出

**Files:**
- Create: `src/core/excel.ts`
- Modify: `src/components/InputPage.vue`、`src/components/SchedulePage.vue`
- Test: `src/core/excel.test.ts`

**Interfaces:**
- Produces: `buildTemplate(nurses: Nurse[]): ArrayBuffer`；`parseBlockedDates(buf: ArrayBuffer, nurses: Nurse[]): { nurses: Nurse[]; warnings: string[] }`；`exportSchedule(s: Schedule, nurses: Nurse[], cfg: Config): ArrayBuffer`

- [ ] **Step 1:** 測試：範本再解析得回相同人員；缺編號列產生 warning 而不丟例外；匯出表第一列含 28 個日期欄。
- [ ] **Step 2:** 執行，預期失敗；以 `xlsx` 實作三個函式。
- [ ] **Step 3:** 把「下載範本」「匯入預約不上班日期」「匯出 Excel」接到畫面。
- [ ] **Step 4:** `npm test` 與 `npm run build` 皆成功。
