<script lang="ts">
import { computed, defineComponent } from 'vue'
import type { PropType } from 'vue'
import type { AuditReport, Issue } from '../core/audit'

export default defineComponent({
  name: 'AuditPanel',
  props: { report: { type: Object as PropType<AuditReport | null>, default: null } },
  setup(props) {
    const sections = computed(() => {
      const defs: { kind: Issue['kind']; title: string }[] = [
        { kind: 'severe', title: '嚴重違規' },
        { kind: 'last', title: '最後排班規則違規' },
        { kind: 'warning', title: '警告' },
        { kind: 'pattern', title: '排班模式不佳' },
        { kind: 'other', title: '其他問題' },
      ]
      return defs
        .map(d => ({ ...d, items: props.report?.issues.filter(i => i.kind === d.kind) ?? [] }))
        .filter(s => s.items.length)
    })
    return { sections }
  },
})
</script>

<template>
  <section v-if="report" class="card" style="margin-top: 24px">
    <h2>班表檢查結果</h2>
    <p class="lead">共 {{ report.issues.length }} 個問題</p>
    <div class="tags">
      <el-tag :type="report.counts.severe ? 'danger' : 'success'" round>嚴重違規 {{ report.counts.severe }}</el-tag>
      <el-tag :type="report.counts.warning ? 'warning' : 'success'" round>警告 {{ report.counts.warning }}</el-tag>
      <el-tag :type="report.counts.last ? 'danger' : 'success'" round>最後排班規則違規 {{ report.counts.last }}</el-tag>
      <el-tag :type="report.counts.pattern ? 'warning' : 'success'" round>排班模式不佳 {{ report.counts.pattern }}</el-tag>
      <el-tag :type="report.counts.other ? 'info' : 'success'" round>其他 {{ report.counts.other }}</el-tag>
    </div>
    <el-alert v-if="!report.issues.length" title="班表完全符合規定" type="success" show-icon :closable="false" />
    <el-collapse v-else>
      <el-collapse-item v-for="s in sections" :key="s.kind" :title="`${s.title}（${s.items.length}）`" :name="s.kind">
        <ul class="issue-list"><li v-for="(i, k) in s.items" :key="k">{{ i.text }}</li></ul>
      </el-collapse-item>
    </el-collapse>
  </section>
</template>
