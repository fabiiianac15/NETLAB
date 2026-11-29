<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from '../../lib/scroll'
import type { Device, Frame, Topology } from '../../sim/types'
import { BCAST } from '../../sim/types'

/**
 * Lienzo de la topología. Dibuja equipos y cables desde el estado vivo
 * de la simulación y expone métodos imperativos para animar tramas,
 * descartes y aprendizajes (ARP / tabla MAC) en tiempo real.
 */
const props = defineProps<{ topo: Topology; selected: string | null }>()
const emit = defineEmits<{ select: [id: string] }>()

const fx = ref<SVGGElement>()

const VLAN_COLORS = ['var(--host)', 'var(--packet)', 'var(--router)', 'var(--switch)']
const vlanColor = (v: number) => (v === 1 ? 'var(--mute)' : VLAN_COLORS[Math.max(0, Math.round(v / 10) - 1) % VLAN_COLORS.length])

export type ProtoColor = Record<Frame['proto'], string>
const PROTO_COLOR: ProtoColor = {
  ARP: '#d99a12',
  ICMP: '#e5482c',
  DHCP: '#17876b',
  TCP: '#2e5bd6',
  HTTP: '#111514',
}

/**
 * En pantallas estrechas la topología se comprime en horizontal y se estira en
 * vertical, para que los equipos no queden diminutos.
 */
const root = ref<SVGSVGElement>()
const compact = ref(false)
let ro: ResizeObserver | null = null
onMounted(() => {
  ro = new ResizeObserver(([e]) => (compact.value = e.contentRect.width < 640))
  if (root.value) ro.observe(root.value)
})
onBeforeUnmount(() => ro?.disconnect())

const center = computed(() => {
  const xs = props.topo.devices.map((d) => d.x)
  return (Math.min(...xs) + Math.max(...xs)) / 2
})
const pos = (d: Device) => (compact.value ? { x: center.value + (d.x - center.value) * 0.42, y: d.y * 1.25 } : { x: d.x, y: d.y })
const view = computed(() => props.topo.devices.map((d) => ({ d, ...pos(d) })))

/** El lienzo se ajusta a los equipos para que se vean lo más grandes posible. */
const viewBox = computed(() => {
  const xs = view.value.map((v) => v.x)
  const ys = view.value.map((v) => v.y)
  const padX = compact.value ? 95 : 150
  const x0 = Math.min(...xs) - padX
  const x1 = Math.max(...xs) + padX
  const y0 = Math.min(...ys) - 80
  const y1 = Math.max(...ys) + 100
  return `${x0} ${y0} ${x1 - x0} ${y1 - y0}`
})

const devById = computed(() => Object.fromEntries(props.topo.devices.map((d) => [d.id, d])))

const links = computed(() =>
  props.topo.links.map((l) => {
    const da = devById.value[l.a.dev]
    const db = devById.value[l.b.dev]
    const a = { ...da, ...pos(da) }
    const b = { ...db, ...pos(db) }
    const ia = da.ifaces.find((i) => i.name === l.a.ifc)!
    const ib = db.ifaces.find((i) => i.name === l.b.ifc)!
    const down = !ia.up || !ib.up
    const lab = (from: { x: number; y: number }, to: { x: number; y: number }, k = 0.24) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - 10 })
    return {
      id: l.id,
      a,
      b,
      down,
      la: { ...lab(a, b), text: ia.name, vlan: ia.vlan },
      lb: { ...lab(b, a), text: ib.name, vlan: ib.vlan },
      vlans: Boolean(props.topo.vlans),
    }
  }),
)

function subtitle(d: Device) {
  if (d.kind === 'switch') return d.ifaces.length + ' puertos'
  if (d.kind === 'router') return d.ifaces.filter((i) => i.ip).map((i) => `${i.name} .${i.ip!.split('.')[3]}`).join(' · ')
  const i = d.ifaces[0]
  return i.ip ? `${i.ip}/${i.prefix}` : 'sin IP'
}

/* ------------- efectos imperativos ------------- */

const NS = 'http://www.w3.org/2000/svg'
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) {
  const e = document.createElementNS(NS, tag)
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)))
  parent?.appendChild(e)
  return e
}

function shortLabel(f: Frame) {
  switch (f.proto) {
    case 'ARP':
      return f.kind === 'Request' ? 'ARP ?' : 'ARP ✓'
    case 'ICMP':
      return f.kind === 'Echo request' ? 'ping →' : 'ping ←'
    case 'DHCP':
      return f.kind
    case 'TCP':
      return f.kind.replace(', ', '-')
    default:
      return f.kind
  }
}

/** Anima una trama por un cable. Devuelve el tween para insertarlo en la línea de tiempo. */
function hop(from: string, to: string, frame: Frame, duration: number) {
  const a = pos(devById.value[from])
  const b = pos(devById.value[to])
  const g = el('g', { class: 'pkt', opacity: 0 }, fx.value)
  const color = PROTO_COLOR[frame.proto]
  if (frame.dst === BCAST) el('circle', { r: 13, fill: 'none', stroke: color, 'stroke-width': 1.5, opacity: 0.55 }, g)
  el('rect', { x: -7, y: -7, width: 14, height: 14, rx: 3, fill: color }, g)
  if (duration > 0.25) {
    const text = shortLabel(frame)
    const w = text.length * 6.4 + 12
    el('rect', { x: -w / 2, y: -31, width: w, height: 17, rx: 8.5, fill: color }, g)
    const t = el('text', { x: 0, y: -19, 'text-anchor': 'middle', class: 'pkt-t' }, g)
    t.textContent = text
  }
  const p = { k: 0 }
  const place = () => {
    const x = a.x + (b.x - a.x) * p.k
    const y = a.y + (b.y - a.y) * p.k
    g.setAttribute('transform', `translate(${x} ${y})`)
  }
  place()
  return gsap
    .timeline({ onComplete: () => g.remove() })
    .set(g, { opacity: 1 })
    .to(p, { k: 1, duration, ease: 'power1.inOut', onUpdate: place })
    .to(g, { opacity: 0, duration: 0.12 }, '>-0.06')
}

/** Cruz roja y motivo junto al equipo donde se descartó algo. */
function drop(devId: string, reason: string) {
  const dev = devById.value[devId]
  if (!dev || !fx.value) return
  const d = pos(dev)
  const outer = el('g', { class: 'drop', transform: `translate(${d.x} ${d.y})` }, fx.value)
  const g = el('g', {}, outer)
  el('circle', { r: 34, fill: 'none', stroke: '#e5482c', 'stroke-width': 2 }, g)
  el('path', { d: 'M-9 -9L9 9M9 -9L-9 9', stroke: '#e5482c', 'stroke-width': 3.5, 'stroke-linecap': 'round', transform: 'translate(26 -26)' }, g)
  const lines = wrap(reason, 34)
  const h = lines.length * 15 + 14
  const box = el('g', { transform: `translate(0 ${d.y > 220 ? -58 - h : 62})` }, g)
  el('rect', { x: -130, y: 0, width: 260, height: h, rx: 10, fill: '#111514' }, box)
  lines.forEach((ln, i) => {
    const t = el('text', { x: 0, y: 19 + i * 15, 'text-anchor': 'middle', class: 'drop-t' }, box)
    t.textContent = ln
  })
  gsap.fromTo(g, { opacity: 0, scale: 0.6, svgOrigin: '0 0' }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' })
  gsap.to(g, { opacity: 0, duration: 0.5, delay: 4.2, onComplete: () => outer.remove() })
}

/** Etiqueta flotante cuando un equipo aprende algo (ARP o tabla MAC). */
function learn(devId: string, text: string) {
  const dev = devById.value[devId]
  if (!dev || !fx.value) return
  const d = pos(dev)
  const outer = el('g', { class: 'learn', transform: `translate(${d.x + 40} ${d.y - 10})` }, fx.value)
  const g = el('g', {}, outer)
  const w = text.length * 6.2 + 14
  el('rect', { x: 0, y: -10, width: w, height: 20, rx: 10, fill: '#17876b' }, g)
  const t = el('text', { x: 7, y: 4, class: 'learn-t' }, g)
  t.textContent = text
  gsap.fromTo(g, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.25 })
  gsap.to(g, { opacity: 0, y: -16, duration: 0.6, delay: 1.6, onComplete: () => outer.remove() })
}

function clear() {
  fx.value?.replaceChildren()
}

function wrap(s: string, n: number) {
  const out: string[] = []
  let cur = ''
  for (const w of s.split(' ')) {
    if ((cur + ' ' + w).trim().length > n) {
      out.push(cur.trim())
      cur = w
    } else cur += ' ' + w
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

defineExpose({ hop, drop, learn, clear })
</script>

<template>
  <svg ref="root" class="canvas" :viewBox="viewBox" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Topología del laboratorio">
    <defs>
      <pattern id="sim-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" /></pattern>
    </defs>
    <rect x="-200" y="-100" width="1400" height="700" fill="url(#sim-dots)" class="dots" />

    <g v-for="l in links" :key="l.id" class="link" :class="{ down: l.down }">
      <line :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y" />
      <g v-for="(p, k) in [l.la, l.lb]" :key="k" :transform="`translate(${p.x} ${p.y})`">
        <text class="port" text-anchor="middle">{{ p.text }}</text>
        <g v-if="l.vlans && p.vlan != null" transform="translate(0 22)">
          <rect x="-19" y="-9" width="38" height="16" rx="8" :fill="vlanColor(p.vlan)" />
          <text class="vlan" text-anchor="middle" y="3">V{{ p.vlan }}</text>
        </g>
      </g>
    </g>

    <g
      v-for="{ d, x, y } in view"
      :key="d.id"
      class="dev"
      :class="{ sel: selected === d.id }"
      :transform="`translate(${x} ${y})`"
      role="button"
      tabindex="0"
      :aria-label="`${d.label}, ${subtitle(d)}. Abrir`"
      :aria-pressed="selected === d.id"
      @click="emit('select', d.id)"
      @keydown.enter.prevent="emit('select', d.id)"
      @keydown.space.prevent="emit('select', d.id)"
    >
      <circle r="44" class="halo" />
      <template v-if="d.kind === 'router'">
        <circle r="28" fill="var(--router)" />
        <path d="M-12 0h24M0 -12v24M-7 -7l14 14M7 -7l-14 14" class="glyph" />
      </template>
      <template v-else-if="d.kind === 'switch'">
        <rect x="-40" y="-18" width="80" height="36" rx="9" fill="var(--switch)" />
        <path d="M-20 -5h32l-6 -5M20 5h-32l6 5" class="glyph" />
      </template>
      <template v-else-if="d.kind === 'server'">
        <rect x="-22" y="-28" width="44" height="56" rx="9" fill="var(--host)" />
        <path d="M-11 -14h22M-11 -3h22M-11 8h12" class="glyph" />
      </template>
      <template v-else>
        <rect x="-25" y="-25" width="50" height="50" rx="11" fill="var(--host)" />
        <path d="M-12 -9h24v15h-24zM-6 11h12" class="glyph" />
      </template>
      <text y="54" class="name" text-anchor="middle">{{ d.label }}</text>
      <text y="70" class="sub" :class="{ warn: subtitle(d) === 'sin IP' }" text-anchor="middle">{{ subtitle(d) }}</text>
    </g>

    <g ref="fx" class="fx" />
  </svg>
</template>

<style scoped>
.canvas {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
  user-select: none;
}
.dots circle {
  fill: rgb(17 21 20 / 0.13);
}
.link line {
  stroke: var(--ink);
  stroke-width: 2;
  transition: stroke 300ms;
}
.link.down line {
  stroke: var(--packet);
  stroke-dasharray: 6 6;
}
.port {
  font: 500 12px var(--font-mono);
  fill: var(--mute);
}
.vlan {
  font: 600 9.5px var(--font-mono);
  fill: var(--paper);
}
.dev {
  cursor: pointer;
  outline: none;
}
.halo {
  fill: transparent;
  stroke: transparent;
  stroke-width: 2;
  transition: fill 200ms, stroke 200ms;
}
@media (hover: hover) and (pointer: fine) {
  .dev:hover .halo {
    fill: rgb(17 21 20 / 0.05);
  }
}
.dev:focus-visible .halo,
.dev.sel .halo {
  stroke: var(--ink);
  stroke-dasharray: 4 4;
  fill: rgb(17 21 20 / 0.04);
}
.glyph {
  stroke: var(--paper);
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.name {
  font: 600 16px var(--font-sans);
  fill: var(--ink);
}
.sub {
  font: 500 12px var(--font-mono);
  fill: var(--mute);
  font-variant-ligatures: none;
}
.sub.warn {
  fill: var(--packet);
}
.fx :deep(.pkt-t) {
  font: 600 10px var(--font-mono);
  fill: #fff;
}
.fx :deep(.drop-t) {
  font: 500 11.5px var(--font-sans);
  fill: var(--paper);
}
.fx :deep(.learn-t) {
  font: 600 10px var(--font-mono);
  fill: #fff;
}
</style>
