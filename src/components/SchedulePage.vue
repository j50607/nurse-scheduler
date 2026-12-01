<script lang="ts">
import { defineComponent, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { repo } from '../historyRepo'
import { createRecord } from '../core/history'
import { download, exportSchedule } from '../core/excel'
import { useStore } from '../state'
import { generateSchedule } from '../core/generate'
import { repairSchedule } from '../core/repair'
import { auditSchedule } from '../core/audit'
import { trySwap } from '../core/swap'
import type { Cell } from '../core/swap'
import ScheduleGrid from './ScheduleGrid.vue'
import AuditPanel from './AuditPanel.vue'

const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

export default defineComponent({
  name: 'SchedulePage',
  components: { ScheduleGrid, AuditPanel },
  setup() {
    const store = useStore()
    const manual = ref(false)
    const picked = ref<Cell[]>([])
    const msg = ref('')
    const busy = ref(false)

    const generate = async () => {
      busy.value = true
      msg.value = '排班中，請稍候…'
      await new Promise(r => setTimeout(r, 30))
      const nurses = plain(store.nurses)
      const cfg = plain(store.cfg)
      const first = generateSchedule(nurses, cfg, store.assignments.value)
      const { schedule, remaining } = repairSchedule(first, nurses, cfg)
      store.schedule.value = schedule
      store.report.value = auditSchedule(schedule, nurses, cfg)
      msg.value = remaining.length ? `已生成班表，但仍有 ${remaining.length} 項未達成，可使用「手動調整模式」微調。` : '已生成班表，人數、Leader 與天數皆符合需求。'
      busy.value = false
    }
    const check = () => {
      if (!store.schedule.value) return
      store.report.value = auditSchedule(store.schedule.value, plain(store.nurses), plain(store.cfg))
      msg.value = ''
    }
    const toggleManual = () => {
      manual.value = !manual.value
      picked.value = []
      msg.value = manual.value ? '手動調整模式：請依序點選兩個排班格，系統會先稽核再交換。' : ''
    }
    const onPick = (c: Cell) => {
      if (!store.schedule.value) return
      picked.value = [...picked.value, c]
      if (picked.value.length < 2) return
      const [a, b] = picked.value
      const r = trySwap(store.schedule.value, plain(store.nurses), plain(store.cfg), a, b)
      picked.value = []
      if (r.ok) {
        store.schedule.value = r.schedule
        store.report.value = r.report
        msg.value = '已交換。'
      } else msg.value = `無法交換：${r.reason}`
    }
    const exportXlsx = () => {
      if (!store.schedule.value) return
      download(exportSchedule(store.schedule.value, plain(store.nurses), plain(store.cfg)), `護理班表_${store.cfg.startDate}.xlsx`)
      ElMessage.success('已匯出 Excel')
    }
    const saveHistory = async () => {
      if (!store.schedule.value) return
      let title: string
      try {
        const r = await ElMessageBox.prompt('為這份班表取個名字，方便日後找到。', '儲存到歷史', {
          inputValue: `${store.cfg.startDate} 四週班表`, confirmButtonText: '儲存', cancelButtonText: '取消', roundButton: true,
        })
        title = r.value
      } catch {
        return
      }
      try {
        await repo.put(createRecord(title, plain(store.nurses), plain(store.cfg), store.schedule.value))
        ElMessage.success('已儲存到歷史班表')
      } catch {
        ElMessage.error('儲存失敗：瀏覽器可能停用了儲存空間（例如無痕模式）')
      }
    }
    const back = () => {
      store.page.value = 'input'
    }
    return { store, manual, picked, msg, busy, generate, check, toggleManual, onPick, back, exportXlsx, saveHistory, plain }
  },
})
</script>

<template>
  <div class="page wide">
    <header class="hero" style="padding-bottom: 24px">
      <h1>四周班表</h1>
      <p>第一步完成，按「生成完整班表」自動排班</p>
    </header>
    <el-alert v-if="store.step1Message.value" :title="store.step1Message.value" type="success" show-icon :closable="false" style="margin-bottom: 20px; white-space: pre-line" />
    <div class="bar">
      <el-button type="primary" round size="large" :loading="busy" @click="generate">生成完整班表（第二步）</el-button>
      <el-button round size="large" :disabled="!store.schedule.value" @click="check">檢查班表</el-button>
      <el-button round size="large" :type="manual ? 'warning' : 'default'" :disabled="!store.schedule.value" @click="toggleManual">{{ manual ? '結束手動調整' : '手動調整模式' }}</el-button>
      <el-button round size="large" :disabled="!store.schedule.value" @click="exportXlsx">匯出 Excel</el-button>
      <el-button round size="large" :disabled="!store.schedule.value" @click="saveHistory">儲存到歷史</el-button>
      <el-button round size="large" plain @click="back">返回輸入</el-button>
    </div>
    <el-alert v-if="msg" :title="msg" :type="msg.startsWith('無法') ? 'error' : 'info'" show-icon :closable="false" style="margin-bottom: 16px" />
    <ScheduleGrid
      v-if="store.schedule.value"
      :schedule="store.schedule.value"
      :nurses="store.nurses"
      :cfg="store.cfg"
      :report="store.report.value"
      :manual="manual"
      :picked="picked"
      @pick="onPick"
    />
    <el-empty v-else description="尚未生成班表" />
    <AuditPanel :report="store.report.value" />
  </div>
</template>
