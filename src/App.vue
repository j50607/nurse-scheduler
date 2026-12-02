<script lang="ts">
import { computed, defineComponent } from 'vue'
import { useStore } from './state'
import InputPage from './components/InputPage.vue'
import SchedulePage from './components/SchedulePage.vue'
import HistoryPage from './components/HistoryPage.vue'

export default defineComponent({
  name: 'App',
  components: { InputPage, SchedulePage, HistoryPage },
  setup() {
    const store = useStore()
    const tab = computed({
      get: () => store.page.value,
      set: (v: 'input' | 'schedule' | 'history') => {
        if (v === 'schedule' && !store.step1Done.value) return
        store.page.value = v
      },
    })
    const options = computed(() => [
      { label: '輸入設定', value: 'input' },
      { label: '班表', value: 'schedule', disabled: !store.step1Done.value },
      { label: '歷史', value: 'history' },
    ])
    return { store, tab, options }
  },
})
</script>

<template>
  <div>
    <nav class="nav">
      <div class="brand">護理排班</div>
      <el-tooltip :disabled="store.step1Done.value" content="請先在輸入設定按「確認資料並前往排班」" placement="bottom">
        <el-segmented v-model="tab" :options="options" />
      </el-tooltip>
    </nav>
    <InputPage v-if="store.page.value === 'input'" />
    <SchedulePage v-else-if="store.page.value === 'schedule'" />
    <HistoryPage v-else />
  </div>
</template>
