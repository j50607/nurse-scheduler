<script lang="ts">
import { defineComponent, h } from 'vue'
import { ElMessage } from 'element-plus'
import { useStore } from '../state'
import { parseDayList } from '../core/calendar'
import { NAME_MAX } from '../core/nurse'
import { validateLast } from '../core/validate'

export default defineComponent({
  name: 'NurseTable',
  setup() {
    const { nurses, cfg, addNurse, removeLast, undoRemove } = useStore()
    const blockedText = (d: number[]) => d.join(', ')
    const setBlocked = (i: number, text: string) => {
      nurses[i].blocked = parseDayList(text).days
    }
    const lastError = (t: string) => validateLast(t, cfg)
    const onRemove = () => {
      const n = removeLast()
      if (!n) return
      const msg = ElMessage({
        type: 'info',
        duration: 6000,
        showClose: true,
        message: h('span', [`已移除第 ${n.id} 位。`, h('a', { class: 'undo', onClick: () => { undoRemove(); msg.close() } }, '復原')]),
      })
    }
    return { cfg, nurses, addNurse, onRemove, blockedText, setBlocked, lastError, NAME_MAX }
  },
})
</script>

<template>
  <section class="card">
    <h2>護理人力資料表</h2>
    <p class="lead">共 {{ nurses.length }} 位。請在「姓名」欄輸入真實姓名（或用上方批量輸入），其他設定可直接在表格內修改，變更會自動儲存在瀏覽器。</p>
    <el-table :data="nurses" max-height="560" size="small">
      <el-table-column label="編號" prop="id" width="64" align="center" />
      <el-table-column label="姓名" min-width="110">
        <template #default="{ row }"><el-input v-model="row.name" class="cellinput" placeholder="輸入姓名" :maxlength="NAME_MAX" /></template>
      </el-table-column>
      <el-table-column label="職稱" min-width="110">
        <template #default="{ row }"><el-input v-model="row.title" class="cellinput" /></template>
      </el-table-column>
      <el-table-column label="最後排班" width="100">
        <template #default="{ row }">
          <el-tooltip :disabled="!lastError(row.last)" :content="lastError(row.last)" placement="top">
            <el-input v-model="row.last" class="cellinput" :class="{ invalid: !!lastError(row.last) }" placeholder="2off" />
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column label="值班身份" width="120">
        <template #default="{ row }">
          <el-select v-model="row.role" class="cellinput"><el-option label="Staff" value="Staff" /><el-option label="Leader" value="Leader" /></el-select>
        </template>
      </el-table-column>
      <el-table-column label="常駐班別" width="170">
        <template #default="{ row }">
          <el-select v-model="row.home" class="cellinput">
            <el-option v-for="s in cfg.shifts" :key="s.code" :label="`${s.code} (${s.name})`" :value="s.code" />
            <el-option label="All (全時段)" value="All" /><el-option label="C (行政班)" value="C" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="可花班" width="90" align="center">
        <template #default="{ row }"><el-switch v-model="row.flex" /></template>
      </el-table-column>
      <el-table-column label="四周天數" width="130">
        <template #default="{ row }"><el-input-number v-model="row.targetDays" :min="0" :max="28" size="small" controls-position="right" /></template>
      </el-table-column>
      <el-table-column label="預約不上班日期" min-width="180">
        <template #default="{ row, $index }">
          <el-input :model-value="blockedText(row.blocked)" placeholder="例如: 5, 10, 15" class="cellinput" @change="(v: string) => setBlocked($index, v)" />
        </template>
      </el-table-column>
    </el-table>
    <div class="row" style="margin-top: 16px">
      <el-button round @click="addNurse">新增護理師</el-button>
      <el-button round type="danger" plain @click="onRemove">移除最後一位</el-button>
    </div>
  </section>
</template>
