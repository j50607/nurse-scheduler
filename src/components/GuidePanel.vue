<script lang="ts">
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'GuidePanel',
  setup() {
    const steps = [
      '四周排班共28天，編號1-28，國定假日和行政班請用編號輸入。',
      '護理人員姓名用逗點分開，快速帶入表格。',
      '確認並調整每日上班人力需求設定。',
      '按下「計算上班天數統計」，自動計算每位護理師需要上班天數。',
      '調整護理人力資料表，檢查最後排班連續性。',
      '花班設定，每個班別1-2位可花班。',
      '輸入最後排班和預約不上班日期，用編號帶入。',
      '按下「分析人天數分配」，顯示三班過剩/不足情況。',
      '按下「確認資料並前往排班」，確認資料正確。',
      '按下「自動排班」自動生成班表。',
      '班表不符規定，可使用「手動調整模式」。',
      '選定兩個排班格，自動稽核後交換。',
      '班表符合規定後，按「匯出 Excel」。',
      '完成排班',
    ]
    return { steps }
  },
})
</script>

<template>
  <section class="card tight">
    <el-collapse model-value="guide" accordion>
      <el-collapse-item title="操作指南 · 14 個步驟" name="guide">
        <ol class="steps">
          <li v-for="(t, i) in steps" :key="i"><b>{{ i + 1 }}</b><span>{{ t }}</span></li>
        </ol>
      </el-collapse-item>
    </el-collapse>
  </section>
</template>
