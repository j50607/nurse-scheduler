<script lang="ts">
import { computed, defineComponent, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { UploadFile } from 'element-plus'
import { useStore } from '../state'
import { calcStats, autoFillTargets } from '../core/stats'
import type { Stats } from '../core/stats'
import { buildStep1 } from '../core/support'
import { parseDayList } from '../core/calendar'
import { buildTemplate, download, parseBlockedDates } from '../core/excel'
import GuidePanel from './GuidePanel.vue'
import DemandTable from './DemandTable.vue'
import NurseTable from './NurseTable.vue'
import SupportPanel from './SupportPanel.vue'

const toText = (d: number[]) => d.join(', ')
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

export default defineComponent({
  name: 'InputPage',
  components: { GuidePanel, DemandTable, NurseTable, SupportPanel },
  setup() {
    const store = useStore()
    const { cfg, nurses } = store
    const stats = ref<Stats | null>(null)
    const nameText = ref('')
    const notice = ref('')

    const holidayText = ref(toText(cfg.holidays))
    const adminText = ref(toText(cfg.adminDays))
    const deputyText = ref(toText(cfg.deputyIds))
    const applyList = (label: string, text: string, set: (d: number[]) => void) => {
      const r = parseDayList(text)
      set(r.days)
      notice.value = r.invalid.length ? `${label}：已忽略無效編號 ${r.invalid.join('、')}（請輸入編號1-28）` : ''
    }
    const onHolidays = () => applyList('國定假日', holidayText.value, d => (cfg.holidays = d))
    const onAdmin = () => applyList('行政班日期', adminText.value, d => (cfg.adminDays = d))
    const onDeputy = () => applyList('副護理長編號', deputyText.value, d => (cfg.deputyIds = d))

    const endDate = computed(() => addDays(cfg.startDate, 27))

    watch([nurses, cfg], () => store.saveLocal(), { deep: true })

    const calc = () => {
      stats.value = calcStats(nurses, cfg)
    }
    const autoFill = () => {
      if (!stats.value) calc()
      const out = autoFillTargets(nurses, stats.value!)
      out.forEach((n, i) => (nurses[i].targetDays = n.targetDays))
    }
    const step1 = () => {
      if (!store.nurses.length) {
        ElMessage.warning('請先新增至少一位護理師')
        return
      }
      const r = buildStep1(nurses, cfg)
      store.assignments.value = r.assignments
      store.step1Message.value = r.message
      store.step1Done.value = true
      store.page.value = 'schedule'
    }
    const clearAll = async () => {
      try {
        await ElMessageBox.confirm('將清除所有輸入與班表資料並回到預設值，無法復原。', '確定重新開始？', {
          confirmButtonText: '清除', cancelButtonText: '取消', type: 'warning', roundButton: true,
        })
      } catch {
        return
      }
      store.clearAll()
      holidayText.value = adminText.value = ''
      deputyText.value = toText(cfg.deputyIds)
      stats.value = null
    }
    const excelFile = ref<File | null>(null)
    const onFile = (f: UploadFile) => {
      excelFile.value = f.raw ?? null
    }
    const downloadTemplate = () => download(buildTemplate(nurses), '預約不上班日期範本.xlsx')
    const importExcel = async () => {
      if (!excelFile.value) {
        ElMessage.warning('請先選擇 Excel 檔案')
        return
      }
      try {
        const r = parseBlockedDates(await excelFile.value.arrayBuffer(), nurses)
        r.nurses.forEach((n, i) => (nurses[i].blocked = n.blocked))
        if (r.warnings.length) ElMessage({ type: 'warning', message: r.warnings.join('；'), duration: 6000 })
        else ElMessage.success('已匯入預約不上班日期')
      } catch {
        ElMessage.error('無法讀取此檔案，請使用「下載範本」的格式')
      }
    }
    const avg = computed(() => (stats.value ? Number(stats.value.average.toFixed(2)) : 0))
    return { excelFile, onFile, downloadTemplate, importExcel, avg, store, cfg, stats, nameText, notice, holidayText, adminText, deputyText, onHolidays, onAdmin, onDeputy, endDate, calc, autoFill, step1, clearAll }
  },
})
</script>

<template>
  <div class="page">
    <header class="hero">
      <h1>排班設定</h1>
      <p>輸入人員與每日人數，算出天數後自動排班。</p>
    </header>

    <GuidePanel />

    <section class="card">
      <h2>基本設定</h2>
      <p class="lead">四週共 28 天，國定假日與行政班請以 1–28 的編號輸入。</p>
      <div class="grid g3">
        <div class="field">
          <label>國定假日（逗號分隔）</label>
          <el-input v-model="holidayText" placeholder="例如：1, 2, 10" @change="onHolidays" />
          <small>請輸入編號 1–28</small>
        </div>
        <div class="field">
          <label>四週排班開始日</label>
          <el-date-picker v-model="cfg.startDate" type="date" value-format="YYYY-MM-DD" format="YYYY/MM/DD" :clearable="false" style="width: 100%" />
        </div>
        <div class="field">
          <label>四週結束日</label>
          <el-input :model-value="endDate" disabled />
        </div>
        <div class="field">
          <label>護理長（不排班者）</label>
          <el-input v-model="cfg.headNurse" placeholder="輸入不排班的護理長姓名" />
        </div>
        <div class="field">
          <label>副護理長編號（逗號分隔）</label>
          <el-input v-model="deputyText" @change="onDeputy" />
          <small>請輸入編號 1–28</small>
        </div>
        <div class="field">
          <label>行政班日期（逗號分隔）</label>
          <el-input v-model="adminText" placeholder="例如：3, 4, 10" @change="onAdmin" />
          <small>請輸入編號 1–28</small>
        </div>
      </div>
      <el-alert v-if="notice" :title="notice" type="warning" show-icon :closable="false" style="margin-top: 16px" />
    </section>

    <section class="card">
      <h2>快速批量輸入護理師姓名</h2>
      <p class="lead">以逗號分隔，依序填入下方資料表。</p>
      <div class="row">
        <el-input class="grow" v-model="nameText" placeholder="例如：小美, 小華, 小明…" />
        <el-button type="primary" round @click="store.fillNames(nameText)">填入姓名欄位</el-button>
      </div>
      <div class="row" style="margin-top: 12px">
        <el-button round size="small" @click="store.fillDefaultRoles">填入預設職稱</el-button>
      </div>
    </section>

    <DemandTable />

    <section class="card tight">
      <el-collapse>
        <el-collapse-item title="進階：Excel 匯入預約不上班日期" name="excel">
      <p class="lead">先下載範本，在「預約不上班日期」欄以逗號填入編號 1–28，再匯入。</p>
      <div class="row">
        <el-upload :auto-upload="false" :limit="1" accept=".xlsx,.xls" :on-change="onFile" :show-file-list="true">
          <el-button round>選擇 Excel 檔案</el-button>
        </el-upload>
        <el-button round @click="downloadTemplate">下載範本</el-button>
        <el-button type="primary" round @click="importExcel">匯入預約不上班日期</el-button>
      </div>
    </el-collapse-item>
      </el-collapse>
    </section>

    <section class="card">
      <h2>四周上班天數統計</h2>
      <p class="lead">依每日需求與人力，自動算出每位護理師需要上班的天數。</p>
      <div class="grid g4">
        <div class="stat"><div class="k">總護理人力數</div><div class="v">{{ stats?.totalNurses ?? store.nurses.length }}</div></div>
        <div class="stat"><div class="k">行政班總天數</div><div class="v">{{ stats?.adminDays ?? 0 }}</div></div>
        <div class="stat"><div class="k">總上班人天數</div><div class="v">{{ stats?.totalPersonDays ?? 0 }}</div></div>
        <div class="stat"><div class="k">平均上班天數</div><div class="v">{{ avg }}</div></div>
        <div class="stat hi"><div class="k">基準天數（無條件進位）</div><div class="v">{{ stats?.base ?? 0 }}</div></div>
        <div class="stat ok"><div class="k">可減班人數</div><div class="v">{{ stats?.reducible ?? 0 }}</div></div>
      </div>
      <div class="row" style="margin-top: 20px">
        <el-button type="primary" round size="large" @click="calc">計算上班天數統計</el-button>
        <el-button round size="large" @click="autoFill">自動帶入目標天數</el-button>
      </div>
      <div v-if="stats" class="split">
        <div><strong style="color: var(--blue)">{{ stats.highCount }} 位護理師</strong><br />排 {{ stats.base }} 天班</div>
        <div><strong style="color: #248a3d">{{ stats.lowCount }} 位護理師</strong><br />排 {{ stats.lowDays }} 天班（減班後）</div>
      </div>
    </section>

    <NurseTable />
    <SupportPanel />

    <div class="center" style="margin: 40px 0">
      <el-button type="primary" round size="large" style="padding: 26px 48px; font-size: 17px" @click="step1">確認資料並前往排班</el-button>
      <p class="muted" style="margin-top: 12px">點擊後將進入排班表頁面，開始排班作業</p>
    </div>

    <footer class="footer">
      <p>資料僅存放於您的瀏覽器，不會上傳。</p>
      <el-button type="danger" plain round @click="clearAll">清除所有資料（重新開始）</el-button>
    </footer>
  </div>
</template>
