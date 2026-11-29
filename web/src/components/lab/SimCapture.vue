<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { compileFilter } from '../../sim/filter'
import type { Frame } from '../../sim/types'
import { BCAST } from '../../sim/types'
import SimFlow from './SimFlow.vue'

export interface CaptureRow {
  no: number
  time: number
  frame: Frame
}

/**
 * Captura en vivo al estilo Wireshark: filtro de visualización con validación,
 * lista de paquetes coloreada, detalle por capas y gráfico de flujo.
 */
const props = defineProps<{
  rows: CaptureRow[]
  filter: string
  selected: number | null
  /** MAC → nombre del equipo */
  who: (mac: string) => string
  /** carriles del gráfico de flujo, de izquierda a derecha */
  lanes: { id: string; label: string }[]
  /** MAC → id del equipo */
  owner: (mac: string) => string | null
}>()
const emit = defineEmits<{ 'update:filter': [v: string]; open: [row: CaptureRow] }>()

const tab = ref<'list' | 'flow'>('list')
const compiled = computed(() => compileFilter(props.filter))
const visible = computed(() => (compiled.value.ok ? props.rows.filter((r) => (compiled.value as { test: (f: Frame) => boolean }).test(r.frame)) : props.rows))
const current = computed(() => props.rows.find((r) => r.no === props.selected) ?? null)

const COLORS: Record<Frame['proto'], string> = { ARP: 'var(--router)', ICMP: 'var(--packet)', DHCP: 'var(--switch)', TCP: 'var(--host)', HTTP: 'var(--ink)' }
const stats = computed(() => {
  const by = new Map<Frame['proto'], number>()
  props.rows.forEach((r) => by.set(r.frame.proto, (by.get(r.frame.proto) ?? 0) + 1))
  const total = props.rows.length || 1
  return [...by.entries()].map(([p, n]) => ({ p, n, w: (n / total) * 100 }))
})

const src = (f: Frame) => f.srcIp && f.proto !== 'ARP' ? f.srcIp : props.who(f.src)
const dst = (f: Frame) => (f.dst === BCAST ? (f.dstIp === '255.255.255.255' ? '255.255.255.255' : 'Broadcast') : f.dstIp && f.proto !== 'ARP' ? f.dstIp : props.who(f.dst))

const list = ref<HTMLElement>()
watch(
  () => props.rows.length,
  async () => {
    await nextTick()
    list.value?.scrollTo({ top: list.value.scrollHeight, behavior: 'smooth' })
  },
)

const suggestions = ['arp', 'icmp', 'dhcp', 'tcp', 'tcp.flags.syn == 1', 'eth.dst == ff:ff:ff:ff:ff:ff']
</script>

<template>
  <section class="cap" aria-label="Captura de paquetes">
    <header class="head">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" :aria-selected="tab === 'list'" @click="tab = 'list'">Paquetes <span class="n tnum">{{ rows.length }}</span></button>
        <button type="button" role="tab" :aria-selected="tab === 'flow'" @click="tab = 'flow'">Flujo</button>
      </div>
      <div class="stats" :aria-label="stats.map((s) => `${s.p}: ${s.n}`).join(', ')">
        <span v-for="s in stats" :key="s.p" :style="{ width: s.w + '%', background: COLORS[s.p] }" :title="`${s.p} · ${s.n}`" />
      </div>
    </header>

    <div class="filter" :class="{ bad: !compiled.ok, good: compiled.ok && filter.trim() }">
      <label for="cap-filter" class="mono">Filtro</label>
      <input
        id="cap-filter"
        :value="filter"
        spellcheck="false"
        autocomplete="off"
        placeholder="arp, icmp, tcp.flags.syn == 1…"
        @input="emit('update:filter', ($event.target as HTMLInputElement).value)"
      />
      <button v-if="filter" type="button" class="x" aria-label="Quitar filtro" @click="emit('update:filter', '')">×</button>
    </div>
    <p v-if="!compiled.ok" class="err mono" role="alert">{{ compiled.error }}</p>
    <div v-else-if="!filter" class="sugs">
      <button v-for="s in suggestions" :key="s" type="button" class="mono" @click="emit('update:filter', s)">{{ s }}</button>
    </div>

    <div v-show="tab === 'list'" class="body">
      <div ref="list" class="table" data-lenis-prevent role="grid" aria-label="Paquetes capturados">
        <div class="tr th" role="row">
          <span>No.</span><span>Tiempo</span><span>Origen</span><span>Destino</span><span>Proto</span><span>Info</span>
        </div>
        <p v-if="!rows.length" class="empty">Aún no hay tráfico. Ejecuta un comando en la consola.</p>
        <p v-else-if="!visible.length" class="empty">Ningún paquete coincide con el filtro.</p>
        <button
          v-for="r in visible"
          :key="r.no"
          type="button"
          role="row"
          class="tr"
          :class="[r.frame.proto.toLowerCase(), { on: r.no === selected }]"
          @click="emit('open', r)"
        >
          <span class="tnum">{{ r.no }}</span>
          <span class="tnum">{{ r.time.toFixed(3) }}</span>
          <span>{{ src(r.frame) }}</span>
          <span>{{ dst(r.frame) }}</span>
          <span class="proto">{{ r.frame.proto }}</span>
          <span class="info">{{ r.frame.info }}</span>
        </button>
      </div>

      <Transition name="det" mode="out-in">
        <div v-if="current" :key="current.no" class="detail" data-lenis-prevent>
          <div class="enc" aria-hidden="true">
            <span v-for="l in current.frame.layers" :key="l.short" :style="{ background: l.color }">{{ l.short }}</span>
          </div>
          <details v-for="(l, i) in current.frame.layers" :key="l.name" :open="i >= current.frame.layers.length - 2">
            <summary><i :style="{ background: l.color }" />{{ l.name }}</summary>
            <dl>
              <template v-for="[k, v] in l.fields" :key="k">
                <dt>{{ k }}</dt>
                <dd>{{ v }}</dd>
              </template>
            </dl>
          </details>
        </div>
        <p v-else class="detail hint">Haz clic en un paquete para ver sus capas.</p>
      </Transition>
    </div>

    <div v-show="tab === 'flow'" class="body flow-body" data-lenis-prevent>
      <SimFlow :rows="visible" :lanes="lanes" :owner="owner" :selected="selected" @open="emit('open', $event)" />
    </div>
  </section>
</template>

<style scoped>
.cap {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: 0 0 0 1px var(--line);
  overflow: hidden;
}
.head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px 6px 6px;
  border-bottom: 1px solid var(--line);
}
.tabs {
  display: flex;
  gap: 2px;
}
.tabs button {
  min-height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font: 500 0.84rem var(--font-sans);
  color: var(--mute);
  cursor: pointer;
}
.tabs button[aria-selected='true'] {
  background: var(--paper-2);
  color: var(--ink);
}
.n {
  font: 500 0.72rem var(--font-mono);
  margin-left: 4px;
}
.stats {
  flex: 1;
  display: flex;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  background: var(--line);
}
.stats span {
  transition: width 400ms var(--ease-out);
}
.filter {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 12px 0;
  padding: 0 6px 0 12px;
  min-height: 40px;
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px var(--line);
  transition: box-shadow 150ms, background-color 150ms;
}
.filter label {
  color: var(--mute);
}
.filter.good {
  background: rgb(23 135 107 / 0.1);
  box-shadow: inset 0 0 0 1.5px var(--switch);
}
.filter.bad {
  background: rgb(229 72 44 / 0.08);
  box-shadow: inset 0 0 0 1.5px var(--packet);
}
.filter input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  font: 500 0.84rem var(--font-mono);
  font-variant-ligatures: none;
  outline: none;
}
.x {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 1.1rem;
  cursor: pointer;
}
.err {
  margin: 6px 14px 0;
  color: var(--packet);
}
.sugs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin: 8px 12px 0;
}
.sugs button {
  min-height: 26px;
  padding: 0 8px;
  border: 1px dashed var(--line);
  border-radius: 6px;
  background: transparent;
  font-variant-ligatures: none;
  color: var(--mute);
  cursor: pointer;
}
.body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  margin-top: 10px;
}
.table {
  overflow: auto;
  font: 400 0.76rem var(--font-mono);
  font-variant-ligatures: none;
}
.tr {
  display: grid;
  grid-template-columns: 36px 62px minmax(90px, 1fr) minmax(90px, 1fr) 50px minmax(160px, 2fr);
  gap: 8px;
  width: 100%;
  min-width: 620px;
  padding: 6px 12px;
  border: 0;
  border-left: 3px solid transparent;
  background: transparent;
  text-align: left;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  white-space: nowrap;
}
.tr span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--paper-2);
  color: var(--mute);
  cursor: default;
  font-weight: 500;
}
.tr.arp { border-left-color: var(--router); background: rgb(217 154 18 / 0.07); }
.tr.icmp { border-left-color: var(--packet); background: rgb(229 72 44 / 0.05); }
.tr.dhcp { border-left-color: var(--switch); background: rgb(23 135 107 / 0.07); }
.tr.tcp { border-left-color: var(--host); background: rgb(46 91 214 / 0.06); }
.tr.http { border-left-color: var(--ink); background: rgb(17 21 20 / 0.05); }
.tr.on {
  background: var(--ink) !important;
  color: var(--paper);
}
.proto {
  font-weight: 600;
}
.empty {
  padding: 18px 12px;
  color: var(--mute);
  font-family: var(--font-sans);
}
.detail {
  max-height: 210px;
  overflow-y: auto;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--line);
  background: var(--paper-2);
}
.detail.hint {
  margin: 0;
  color: var(--mute);
  font-size: 0.86rem;
}
.enc {
  display: flex;
  gap: 3px;
  margin-bottom: 8px;
}
.enc span {
  padding: 4px 10px;
  border-radius: 6px;
  color: #fff;
  font: 600 0.7rem var(--font-mono);
}
details {
  border-top: 1px solid var(--line);
}
summary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}
summary i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 2px 16px;
  margin: 0 0 8px 16px;
  font: 400 0.76rem var(--font-mono);
  font-variant-ligatures: none;
}
dt {
  color: var(--mute);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.flow-body {
  display: block;
  overflow: auto;
}
.det-enter-active {
  transition: opacity 200ms var(--ease-out), transform 200ms var(--ease-out);
}
.det-leave-active {
  transition: opacity 100ms;
}
.det-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.det-leave-to {
  opacity: 0;
}
</style>
