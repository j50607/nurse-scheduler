<script lang="ts">
import { defineComponent, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { UploadFile } from 'element-plus'
import { useStore } from '../state'
import { repo } from '../historyRepo'
import { importRecords, parseBackup, serializeBackup } from '../core/history'
import type { HistoryRecord } from '../core/history'

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${t.getFullYear()}/${p(t.getMonth() + 1)}/${p(t.getDate())}`
}

export default defineComponent({
  name: 'HistoryPage',
  setup() {
    const store = useStore()
    const records = ref<HistoryRecord[]>([])
    const loading = ref(true)
    const failed = ref(false)

    const refresh = async () => {
      try {
        records.value = await repo.list()
        failed.value = false
      } catch {
        failed.value = true
      } finally {
        loading.value = false
      }
    }
    onMounted(refresh)

    const period = (row: object) => {
      const r = row as HistoryRecord
      return `${r.startDate.replace(/-/g, '/')} – ${addDays(r.startDate, 27)}`
    }
    const savedAt = (row: object) => new Date((row as HistoryRecord).savedAt).toLocaleString('zh-TW', { hour12: false })

    const load = async (row: object) => {
      const r = row as HistoryRecord
      try {
        await ElMessageBox.confirm('載入後會取代目前輸入的人員、設定與班表。', `載入「${r.title}」？`, {
          confirmButtonText: '載入', cancelButtonText: '取消', roundButton: true,
        })
      } catch {
        return
      }
      store.applySnapshot(r)
    }
    const remove = async (row: object) => {
      const r = row as HistoryRecord
      try {
        await ElMessageBox.confirm('刪除後無法復原。', `刪除「${r.title}」？`, {
          confirmButtonText: '刪除', cancelButtonText: '取消', type: 'warning', roundButton: true,
        })
      } catch {
        return
      }
      await repo.remove(r.id)
      await refresh()
    }

    const exportBackup = () => {
      if (!records.value.length) return ElMessage.info('目前沒有歷史班表可匯出')
      const blob = new Blob([serializeBackup(records.value)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `護理班表備份_${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
    }
    const importBackup = async (f: UploadFile) => {
      if (!f.raw) return
      const parsed = parseBackup(await f.raw.text())
      if (parsed.error) return ElMessage.error(parsed.error)
      const n = await importRecords(repo, parsed.records)
      await refresh()
      ElMessage.success(`已匯入 ${n} 筆歷史班表`)
    }
    return { records, loading, failed, period, savedAt, load, remove, exportBackup, importBackup }
  },
})
</script>

<template>
  <div class="page">
    <header class="hero" style="padding-bottom: 24px">
      <h1>歷史班表</h1>
      <p>每一筆都連同當時的人員與設定一起保存</p>
    </header>

    <el-alert type="info" show-icon :closable="false" style="margin-bottom: 20px"
      title="歷史班表只存放在這台電腦的這個瀏覽器，清除網站資料或換瀏覽器就會消失。建議定期按「匯出備份」另存檔案。" />

    <section class="card">
      <div class="row" style="margin-bottom: 16px">
        <el-button round @click="exportBackup">匯出備份（JSON）</el-button>
        <el-upload :auto-upload="false" :show-file-list="false" accept=".json,application/json" :on-change="importBackup">
          <el-button round>匯入備份</el-button>
        </el-upload>
      </div>
      <el-alert v-if="failed" type="error" show-icon :closable="false" title="無法讀取瀏覽器儲存空間（可能是無痕模式或已被停用），歷史班表功能暫時無法使用。" />
      <el-table v-else :data="records" v-loading="loading" empty-text="尚無歷史班表，到「班表」頁生成後按「儲存到歷史」">
        <el-table-column label="名稱" prop="title" min-width="200" />
        <el-table-column label="期間" min-width="200"><template #default="{ row }">{{ period(row) }}</template></el-table-column>
        <el-table-column label="儲存時間" min-width="170"><template #default="{ row }">{{ savedAt(row) }}</template></el-table-column>
        <el-table-column label="檢查結果" min-width="190">
          <template #default="{ row }">
            <el-tag :type="row.summary.severe ? 'danger' : 'success'" round size="small">嚴重 {{ row.summary.severe }}</el-tag>
            <el-tag :type="row.summary.other ? 'info' : 'success'" round size="small" style="margin-left: 6px">其他 {{ row.summary.other }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column width="150" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="load(row)">載入</el-button>
            <el-button link type="danger" @click="remove(row)">刪除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>
