<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import type { Device, Topology } from '../../sim/types'
import { isIp, prefixToMask } from '../../sim/net'

/** Panel del equipo seleccionado: configuración editable y tablas en vivo. */
const props = defineProps<{ device: Device; topo: Topology }>()
const emit = defineEmits<{ close: []; changed: [what: string] }>()

const isHost = computed(() => props.device.kind === 'pc' || props.device.kind === 'server')
const prefixes = [8, 16, 24, 25, 26, 27, 28, 29, 30]
const vlanIds = computed(() => [...new Set([1, ...Object.keys(props.topo.vlans ?? {}).map(Number), ...props.device.ifaces.map((i) => i.vlan ?? 1)])].sort((a, b) => a - b))

/* Borrador del host: se aplica con el botón, para que el cambio sea consciente */
const draft = reactive({ ip: '', prefix: 24, gateway: '' })
function load() {
  const i = props.device.ifaces[0]
  draft.ip = i.ip ?? ''
  draft.prefix = i.prefix ?? 24
  draft.gateway = props.device.gateway ?? ''
}
watch(() => props.device.id, load, { immediate: true })
watch(() => [props.device.ifaces[0].ip, props.device.gateway], load)

const errors = computed(() => ({
  ip: draft.ip && !isIp(draft.ip) ? 'IP no válida' : '',
  gateway: draft.gateway && !isIp(draft.gateway) ? 'IP no válida' : '',
}))
const dirty = computed(() => {
  const i = props.device.ifaces[0]
  return draft.ip !== (i.ip ?? '') || draft.prefix !== (i.prefix ?? 24) || draft.gateway !== (props.device.gateway ?? '')
})
function apply() {
  if (errors.value.ip || errors.value.gateway) return
  const i = props.device.ifaces[0]
  i.ip = draft.ip || undefined
  i.prefix = draft.ip ? draft.prefix : undefined
  props.device.gateway = draft.gateway || undefined
  emit('changed', `${props.device.label}: IP ${draft.ip || '—'} /${draft.prefix}, gateway ${draft.gateway || '—'}`)
}

function setVlan(name: string, v: number) {
  const i = props.device.ifaces.find((x) => x.name === name)!
  i.vlan = v
  Object.keys(props.device.macTable).forEach((k) => props.device.macTable[k].port === name && delete props.device.macTable[k])
  emit('changed', `${props.device.label} ${name} → VLAN ${v}`)
}
function toggle(name: string) {
  const i = props.device.ifaces.find((x) => x.name === name)!
  i.up = !i.up
  emit('changed', `${props.device.label} ${name} ${i.up ? 'no shutdown' : 'shutdown'}`)
}

const arpRows = computed(() => Object.entries(props.device.arp))
const macRows = computed(() => Object.entries(props.device.macTable))
const vlanName = (v: number) => props.topo.vlans?.[v] ?? (v === 1 ? 'default' : '')
</script>

<template>
  <aside class="insp" :aria-label="`Panel de ${device.label}`" data-lenis-prevent>
    <header>
      <div>
        <p class="eyebrow">{{ { pc: 'Equipo', server: 'Servidor', switch: 'Switch', router: 'Router' }[device.kind] }}</p>
        <h3>{{ device.label }}</h3>
      </div>
      <button type="button" class="close" aria-label="Cerrar panel" @click="emit('close')">
        <svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
      </button>
    </header>

    <!-- Host -->
    <form v-if="isHost" class="sec" @submit.prevent="apply">
      <p class="sec-t">Configuración IP</p>
      <label class="f">
        <span>Dirección IPv4</span>
        <input v-model.trim="draft.ip" placeholder="192.168.10.20" :aria-invalid="!!errors.ip" inputmode="decimal" />
        <small v-if="errors.ip">{{ errors.ip }}</small>
      </label>
      <label class="f">
        <span>Máscara</span>
        <select v-model.number="draft.prefix">
          <option v-for="p in prefixes" :key="p" :value="p">/{{ p }} · {{ prefixToMask(p) }}</option>
        </select>
      </label>
      <label class="f">
        <span>Puerta de enlace</span>
        <input v-model.trim="draft.gateway" placeholder="(vacía)" :aria-invalid="!!errors.gateway" inputmode="decimal" />
        <small v-if="errors.gateway">{{ errors.gateway }}</small>
      </label>
      <button type="submit" class="btn apply" :disabled="!dirty || !!errors.ip || !!errors.gateway">Aplicar</button>
      <p class="mac mono">MAC {{ device.ifaces[0].mac }}</p>
      <p v-if="device.dhcpServer" class="badge mono">Servidor DHCP · pool {{ device.dhcpServer.network }}/{{ device.dhcpServer.prefix }}</p>
      <p v-if="device.http" class="badge mono">Servidor web · puerto 80</p>
    </form>

    <!-- Switch -->
    <div v-else-if="device.kind === 'switch'" class="sec">
      <p class="sec-t">Puertos</p>
      <div v-for="i in device.ifaces" :key="i.name" class="port">
        <span class="mono pn">{{ i.name }}</span>
        <select :value="i.vlan ?? 1" :aria-label="`VLAN de ${i.name}`" @change="setVlan(i.name, Number(($event.target as HTMLSelectElement).value))">
          <option v-for="v in vlanIds" :key="v" :value="v">VLAN {{ v }} {{ vlanName(v) }}</option>
        </select>
        <button type="button" class="sw" :aria-pressed="i.up" :aria-label="`${i.name} ${i.up ? 'encendido' : 'apagado'}`" @click="toggle(i.name)"><i /></button>
      </div>
    </div>

    <!-- Router -->
    <div v-else class="sec">
      <p class="sec-t">Interfaces</p>
      <div v-for="i in device.ifaces" :key="i.name" class="port">
        <span class="mono pn">{{ i.name }}</span>
        <span class="mono ipv">{{ i.ip ? `${i.ip}/${i.prefix}` : 'sin IP' }}</span>
        <button type="button" class="sw" :aria-pressed="i.up" :aria-label="`${i.name} ${i.up ? 'encendida' : 'apagada'}`" @click="toggle(i.name)"><i /></button>
      </div>
    </div>

    <div v-if="device.kind !== 'switch'" class="sec">
      <p class="sec-t">Tabla ARP <span class="mono tnum">{{ arpRows.length }}</span></p>
      <p v-if="!arpRows.length" class="none">Vacía. Se llena cuando el equipo habla con alguien.</p>
      <TransitionGroup v-else name="row" tag="table" class="tbl">
        <tr v-for="[ip, mac] in arpRows" :key="ip"><td>{{ ip }}</td><td>{{ mac }}</td></tr>
      </TransitionGroup>
    </div>
    <div v-else class="sec">
      <p class="sec-t">Tabla MAC <span class="mono tnum">{{ macRows.length }}</span></p>
      <p v-if="!macRows.length" class="none">Vacía. El switch aprende al ver tramas.</p>
      <TransitionGroup v-else name="row" tag="table" class="tbl">
        <tr v-for="[mac, v] in macRows" :key="mac"><td>{{ mac }}</td><td>{{ v.port }}</td><td>V{{ v.vlan }}</td></tr>
      </TransitionGroup>
    </div>
  </aside>
</template>

<style scoped>
.insp {
  display: grid;
  gap: 4px;
  align-content: start;
  width: 300px;
  max-height: 100%;
  overflow-y: auto;
  padding: 16px;
  border-radius: var(--r-lg);
  background: rgb(238 236 229 / 0.94);
  backdrop-filter: blur(12px);
  box-shadow: 0 0 0 1px var(--line), 0 24px 50px -20px rgb(17 21 20 / 0.35);
}
header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 6px;
}
h3 {
  font-size: 1.5rem;
  margin-top: 4px;
}
.close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 10px;
  background: var(--paper-2);
  cursor: pointer;
}
.sec {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  margin-top: 6px;
}
.sec-t {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  font-weight: 600;
}
.f {
  display: grid;
  gap: 4px;
  font-size: 0.78rem;
  color: var(--mute);
}
.f input,
.f select,
.port select {
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--paper);
  font: 500 0.86rem var(--font-mono);
  color: var(--ink);
}
.f input:focus,
.f select:focus {
  outline: none;
  border-color: var(--host);
}
.f input[aria-invalid='true'] {
  border-color: var(--packet);
}
.f small {
  color: var(--packet);
}
.apply {
  justify-self: start;
  min-height: 38px;
}
.apply:disabled {
  opacity: 0.35;
  cursor: default;
}
.mac,
.badge {
  color: var(--mute);
}
.badge {
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--paper-2);
}
.port {
  display: grid;
  grid-template-columns: 54px 1fr 44px;
  align-items: center;
  gap: 8px;
}
.pn {
  font-weight: 600;
}
.ipv {
  color: var(--mute);
}
.port select {
  min-height: 34px;
  font-size: 0.76rem;
}
.sw {
  position: relative;
  width: 40px;
  height: 24px;
  border: 0;
  border-radius: 12px;
  background: var(--packet);
  cursor: pointer;
  transition: background-color 200ms;
}
.sw[aria-pressed='true'] {
  background: var(--switch);
}
.sw i {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transition: transform 200ms var(--ease-out);
}
.sw[aria-pressed='true'] i {
  transform: translateX(16px);
}
.none {
  font-size: 0.8rem;
  color: var(--mute);
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font: 400 0.72rem var(--font-mono);
}
.tbl td {
  padding: 5px 4px;
  border-top: 1px solid var(--line);
}
.row-enter-active {
  transition: background-color 1.2s;
}
.row-enter-from {
  background: rgb(23 135 107 / 0.3);
}
</style>
