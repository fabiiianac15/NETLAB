<script setup lang="ts">
import { computed } from 'vue'
import type { CaptureRow } from './SimCapture.vue'
import { BCAST } from '../../sim/types'

/**
 * Gráfico de flujo (como Statistics → Flow Graph en Wireshark): un carril por
 * equipo y una flecha por trama, en orden. El broadcast se dibuja hacia todos.
 */
const props = defineProps<{
  rows: CaptureRow[]
  lanes: { id: string; label: string }[]
  owner: (mac: string) => string | null
  selected: number | null
}>()
const emit = defineEmits<{ open: [row: CaptureRow] }>()

const COLORS = { ARP: '#d99a12', ICMP: '#e5482c', DHCP: '#17876b', TCP: '#2e5bd6', HTTP: '#111514' } as const
const LANE = 150
const ROW = 34
const TOP = 46
const width = computed(() => Math.max(1, props.lanes.length) * LANE)
const xOf = (id: string | null) => {
  const i = props.lanes.findIndex((l) => l.id === id)
  return i < 0 ? -1 : i * LANE + LANE / 2
}
const arrows = computed(() =>
  props.rows.map((r, i) => {
    const f = r.frame
    const x1 = xOf(props.owner(f.src))
    const bc = f.dst === BCAST
    let x2 = bc ? -1 : xOf(props.owner(f.dst))
    if (bc) x2 = x1 < width.value / 2 ? width.value - 14 : 14
    const y = TOP + i * ROW + 20
    return { r, x1, x2, y, bc, color: COLORS[f.proto], label: `${f.proto} · ${f.kind}` }
  }),
)
const height = computed(() => TOP + props.rows.length * ROW + 30)
</script>

<template>
  <p v-if="!rows.length" class="empty">El diagrama se dibuja solo mientras viajan los paquetes.</p>
  <svg v-else class="flow" :viewBox="`0 0 ${width} ${height}`" :width="width" :height="height" role="img" aria-label="Diagrama de flujo de los paquetes">
    <g v-for="(l, i) in lanes" :key="l.id">
      <text :x="i * LANE + LANE / 2" y="22" text-anchor="middle" class="lane">{{ l.label }}</text>
      <line :x1="i * LANE + LANE / 2" :x2="i * LANE + LANE / 2" y1="32" :y2="height - 10" class="life" />
    </g>
    <g
      v-for="a in arrows"
      :key="a.r.no"
      class="ar"
      :class="{ on: a.r.no === selected }"
      role="button"
      tabindex="0"
      @click="emit('open', a.r)"
      @keydown.enter="emit('open', a.r)"
    >
      <rect x="0" :y="a.y - 18" :width="width" height="30" class="hit" />
      <line :x1="a.x1" :x2="a.x2" :y1="a.y" :y2="a.y" :stroke="a.color" stroke-width="2" :stroke-dasharray="a.bc ? '5 4' : undefined" />
      <path :d="a.x2 > a.x1 ? `M${a.x2} ${a.y}l-8 -4.5v9z` : `M${a.x2} ${a.y}l8 -4.5v9z`" :fill="a.color" />
      <text :x="(a.x1 + a.x2) / 2" :y="a.y - 6" text-anchor="middle" class="lbl">{{ a.label }}</text>
      <text x="6" :y="a.y + 4" class="no">{{ a.r.no }}</text>
    </g>
  </svg>
</template>

<style scoped>
.empty {
  padding: 18px 12px;
  color: var(--mute);
}
.flow {
  display: block;
  min-width: 100%;
  font-variant-ligatures: none;
}
.lane {
  font: 600 12px var(--font-sans);
  fill: var(--ink);
}
.life {
  stroke: var(--line);
  stroke-width: 2;
  stroke-dasharray: 3 4;
}
.ar {
  cursor: pointer;
  outline: none;
}
.hit {
  fill: transparent;
}
.ar:hover .hit,
.ar:focus-visible .hit {
  fill: rgb(17 21 20 / 0.04);
}
.ar.on .hit {
  fill: rgb(17 21 20 / 0.08);
}
.lbl {
  font: 500 10.5px var(--font-mono);
  fill: var(--ink);
}
.no {
  font: 500 10px var(--font-mono);
  fill: var(--mute);
}
</style>
