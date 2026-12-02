<script lang="ts">
import { computed, defineComponent } from 'vue'
import type { PropType } from 'vue'
import type { Config, Nurse, Schedule } from '../core/types'
import type { AuditReport } from '../core/audit'
import { isWork } from '../core/audit'
import { dateOf, isHoliday } from '../core/calendar'
import { activeShifts, shiftDef } from '../core/shifts'
import { displayName } from '../core/nurse'

const WD = ['日', '一', '二', '三', '四', '五', '六']

export default defineComponent({
  name: 'ScheduleGrid',
  props: {
    schedule: { type: Object as PropType<Schedule>, required: true },
    nurses: { type: Array as PropType<Nurse[]>, required: true },
    cfg: { type: Object as PropType<Config>, required: true },
    report: { type: Object as PropType<AuditReport | null>, default: null },
    manual: { type: Boolean, default: false },
    picked: { type: Object as PropType<{ nurseId: number; day: number }[]>, default: () => [] },
  },
  emits: ['pick'],
  setup(props, { emit }) {
    const days = Array.from({ length: 28 }, (_, i) => i + 1)
    const act = computed(() => activeShifts(props.cfg, props.schedule))
    const label = (c: string) => (['D', 'E', 'N'].includes(c) ? shiftDef(props.cfg, c)?.name ?? c : c)
    const head = computed(() =>
      days.map(d => {
        const dt = dateOf(props.cfg, d)
        return { d, wd: WD[dt.getDay()], md: `${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`, hol: isHoliday(props.cfg, d) }
      }),
    )
    const cellStyle = (c: string) => {
      const def = shiftDef(props.cfg, c)
      return def ? { background: def.bg, color: def.fg } : {}
    }
    const rows = computed(() =>
      props.nurses.map(n => {
        const row = props.schedule[n.id] ?? []
        const worked = row.filter(isWork).length
        const holOff = days.filter(d => isHoliday(props.cfg, d) && row[d - 1] === 'off').length
        const notes: string[] = []
        const diff = worked - n.targetDays
        if (diff < 0) notes.push(`缺${-diff}天`)
        if (diff > 0) notes.push(`多${diff}天`)
        const mine = props.report?.issues.filter(i => i.nurseId === n.id) ?? []
        if (mine.some(i => i.kind === 'severe' || i.kind === 'last')) notes.push('違規')
        if (mine.some(i => i.kind === 'warning')) notes.push('連續上班')
        if (mine.some(i => i.kind === 'pattern')) notes.push('排班模式不佳')
        const codes = props.cfg.shifts.map(s => s.code)
        const cross = codes.find(s => s !== n.home && row.includes(s))
        const tag = cross && codes.includes(n.home) ? `${n.home}→${cross}花班` : ''
        return {
          n, row, worked, holOff, tag,
          counts: act.value.map(c => row.filter(x => x === c).length),
          eval: notes.length ? notes.join('/') : '✓ 符合',
        }
      }),
    )
    const isPicked = (id: number, d: number) => props.picked.some(p => p.nurseId === id && p.day === d)
    const click = (nurseId: number, day: number) => props.manual && emit('pick', { nurseId, day })
    return { displayName, days, act, label, head, rows, cellStyle, isPicked, click }
  },
})
</script>

<template>
  <div class="grid-wrap" :class="{ manual }">
    <table class="sg">
      <thead>
        <tr>
          <th class="nm">姓名</th><th>職稱</th><th>最後排班</th>
          <th v-for="h in head" :key="h.d" :class="{ hol: h.hol }">{{ h.d }}<br />{{ h.wd }}<br />{{ h.md }}</th>
          <th v-for="c in act" :key="c">{{ label(c) }}天數</th>
          <th>總天數</th><th>目標天數</th><th>假日off天數</th><th>評估</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.n.id">
          <td class="nm" :title="`${r.n.id}號 ${displayName(r.n)}${r.n.title ? '・' + r.n.title : ''}`">
            <div class="nmline"><span class="idno">{{ r.n.id }}</span><span class="nmtext">{{ displayName(r.n) }}</span></div>
            <div v-if="r.tag" class="nmtag">{{ r.tag }}</div>
          </td>
          <td class="info" :title="r.n.title"><div class="ttlcell">{{ r.n.title }}</div></td>
          <td class="info">{{ r.n.last }}</td>
          <td
            v-for="d in days"
            :key="d"
            class="cell"
            :class="[r.row[d - 1] === 'off' ? 'off' : r.row[d - 1] === 'C' ? 'C' : '', { pick: isPicked(r.n.id, d), hol: head[d - 1].hol }]"
            :style="cellStyle(r.row[d - 1])"
            @click="click(r.n.id, d)"
          >{{ r.row[d - 1] }}</td>
          <td v-for="(v, i) in r.counts" :key="act[i]" class="info">{{ v }}</td>
          <td class="info"><b>{{ r.worked }}</b></td><td class="info">{{ r.n.targetDays }}</td><td class="info">{{ r.holOff }}</td>
          <td class="info">{{ r.eval }}</td>
        </tr>
      </tbody>
      <tfoot v-if="report">
        <tr v-for="c in act" :key="c">
          <td class="nm" colspan="3">{{ label(c) }}人數</td>
          <td v-for="(x, i) in report.dailyCounts[c]" :key="i" :class="{ over: x.actual > x.need, under: x.actual < x.need }">{{ x.actual }}/{{ x.need }}</td>
          <td :colspan="act.length + 4" class="info">每日{{ label(c) }}人數統計 (實際/需求)</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
