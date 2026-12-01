<script lang="ts">
import { computed, defineComponent, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useStore } from '../state'
import { fmtHour } from '../core/shifts'
import type { ShiftDef } from '../core/types'

const PALETTE = [
  { bg: '#fde2c8', fg: '#a34a00' },
  { bg: '#e3f5c8', fg: '#3d7a00' },
  { bg: '#e0e7ff', fg: '#3730a3' },
  { bg: '#fbd5e5', fg: '#9d174d' },
  { bg: '#d1fae5', fg: '#047857' },
  { bg: '#e2e8f0', fg: '#334155' },
]

export default defineComponent({
  name: 'DemandTable',
  setup() {
    const { cfg, nurses } = useStore()
    const show = ref(false)
    const form = reactive({ code: '', name: '', start: 8, end: 20 })
    const rows = computed(() => cfg.shifts)
    const time = (row: object) => {
      const s = row as ShiftDef
      return `${fmtHour(s.start)}–${fmtHour(s.end)}${s.end > 24 ? '（隔日）' : ''}`
    }

    const add = () => {
      const code = form.code.trim().toUpperCase()
      if (!/^[A-Z][A-Z0-9]{0,5}$/.test(code)) return ElMessage.warning('代碼請用英文字母開頭，最多 6 碼，例如 D10')
      if (['OFF', 'ALL', 'C'].includes(code) || cfg.shifts.some(s => s.code === code)) return ElMessage.warning('這個代碼已被使用')
      if (!form.name.trim()) return ElMessage.warning('請輸入班別名稱')
      if (!(form.end > form.start) || form.end - form.start > 24) return ElMessage.warning('下班時間需晚於上班時間，且不超過 24 小時')
      const color = PALETTE[(cfg.shifts.length - 7 + PALETTE.length * 10) % PALETTE.length]
      cfg.shifts.push({ code, name: form.name.trim(), start: form.start, end: form.end, bg: color.bg, fg: color.fg, builtin: false })
      cfg.demand[code] = 0
      show.value = false
      form.code = form.name = ''
    }
    const remove = (code: string) => {
      if (nurses.some(n => n.home === code)) return ElMessage.warning(`有護理師常駐在 ${code}，請先改掉再刪除`)
      cfg.shifts.splice(cfg.shifts.findIndex(s => s.code === code), 1)
      delete cfg.demand[code]
    }
    return { cfg, rows, show, form, time, add, remove }
  },
})
</script>

<template>
  <section class="card">
    <h2>班別與每日人數</h2>
    <p class="lead">每個班別設定每天所需的人數（不分平日假日）。新增的班別人數另外計算，不折抵 D、E、N。</p>
    <el-table :data="rows" row-key="code">
      <el-table-column label="班別" min-width="170">
        <template #default="{ row }">
          <span class="chip" :style="{ background: row.bg, color: row.fg }">{{ row.code }}</span>
          <span class="shiftname">{{ row.name }}</span>
          <div class="muted">{{ time(row) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="每日人數" min-width="160">
        <template #default="{ row }"><el-input-number v-model="cfg.demand[row.code]" :min="0" controls-position="right" /></template>
      </el-table-column>
      <el-table-column width="72" align="center">
        <template #default="{ row }"><el-button v-if="!row.builtin" link type="danger" @click="remove(row.code)">刪除</el-button></template>
      </el-table-column>
    </el-table>

    <div class="row" style="margin-top: 16px">
      <el-button round @click="show = true">新增班別</el-button>
      <div class="field" style="flex-direction: row; align-items: center; gap: 8px; margin-left: auto">
        <label>班與班之間最少休息</label>
        <el-input-number v-model="cfg.minRestHours" :min="0" :max="12" size="small" controls-position="right" style="width: 110px" />
        <label>小時</label>
      </div>
    </div>
    <p class="muted" style="margin-top: 8px">休息規則：同一人相鄰兩天的班，前一班下班到下一班上班需至少間隔上述小時數（勞基法第 34 條為 11 小時），違反者列為嚴重違規。</p>

    <el-dialog v-model="show" title="新增班別" width="420px" align-center>
      <div class="grid" style="grid-template-columns: 1fr 1fr">
        <div class="field"><label>代碼</label><el-input v-model="form.code" placeholder="例如 D10" maxlength="6" /></div>
        <div class="field"><label>名稱</label><el-input v-model="form.name" placeholder="例如 早10到晚10" /></div>
        <div class="field"><label>上班時間（時）</label><el-input-number v-model="form.start" :min="0" :max="23" controls-position="right" /></div>
        <div class="field"><label>下班時間（時，跨日加 24）</label><el-input-number v-model="form.end" :min="1" :max="47" controls-position="right" /></div>
      </div>
      <p class="muted" style="margin-top: 12px">下班時間跨日時請加 24，例如晚上 8 點到隔天早上 8 點，填上班 20、下班 32。</p>
      <template #footer>
        <el-button round @click="show = false">取消</el-button>
        <el-button type="primary" round @click="add">新增</el-button>
      </template>
    </el-dialog>
  </section>
</template>
