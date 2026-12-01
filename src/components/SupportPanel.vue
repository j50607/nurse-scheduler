<script lang="ts">
import { defineComponent } from 'vue'
import { useStore } from '../state'
import { analyzeSupport } from '../core/support'

export default defineComponent({
  name: 'SupportPanel',
  setup() {
    const { nurses, cfg } = useStore()
    const analyze = () => {
      const a = analyzeSupport(nurses, cfg)
      cfg.support.dToE = a.dToE
      cfg.support.eToN = a.eToN
      cfg.support.nToE = a.nToE
    }
    return { cfg, analyze }
  },
})
</script>

<template>
  <section class="card">
    <h2>支援人力分配</h2>
    <p class="lead">設定各類支援的天數，支援天數將分配給可花班人員。</p>
    <el-button type="primary" round @click="analyze">分析人天數分配</el-button>
    <div class="grid g3" style="margin-top: 20px">
      <div class="field"><label>白班支援小夜班 · 班表顯示 E</label><el-input-number v-model="cfg.support.dToE" :min="0" controls-position="right" /></div>
      <div class="field"><label>小夜班支援大夜班 · 班表顯示 N</label><el-input-number v-model="cfg.support.eToN" :min="0" controls-position="right" /></div>
      <div class="field"><label>大夜班支援小夜班 · 班表顯示 E</label><el-input-number v-model="cfg.support.nToE" :min="0" controls-position="right" /></div>
    </div>
  </section>
</template>
