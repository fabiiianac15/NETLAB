<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'

/**
 * Topología del Laboratorio B dibujada en capas con parallax:
 * la cuadrícula se mueve lento, los enlaces a velocidad media y los
 * dispositivos más rápido. Un paquete ICMP recorre el camino y vuelve.
 */
const root = ref<SVGSVGElement>()
let ctx: gsap.Context | null = null

const nodes = [
  { id: 'pc', x: 70, y: 250, label: 'PC-A', ip: '192.168.10.10', color: 'var(--host)', shape: 'host' },
  { id: 'sw', x: 260, y: 170, label: 'SW1', ip: '2960 · VLAN 1', color: 'var(--switch)', shape: 'switch' },
  { id: 'r1', x: 450, y: 250, label: 'R1', ip: 'G0/0 .10.1 · G0/1 .20.1', color: 'var(--router)', shape: 'router' },
  { id: 'srv', x: 620, y: 150, label: 'Server', ip: '192.168.20.10', color: 'var(--host)', shape: 'host' },
]
const path = 'M70 250 L260 170 L450 250 L620 150'

onMounted(() => {
  if (reducedMotion.value || !root.value) return
  ctx = gsap.context(() => {
    gsap.utils.toArray<SVGGElement>('[data-speed]').forEach((layer) => {
      const s = Number(layer.dataset.speed)
      gsap.to(layer, {
        yPercent: -s * 30,
        ease: 'none',
        scrollTrigger: { trigger: root.value, start: 'top top', end: 'bottom top', scrub: true },
      })
    })
    const line = root.value!.querySelector<SVGPathElement>('#hero-path')!
    const len = line.getTotalLength()
    const pkt = root.value!.querySelector<SVGGElement>('#hero-pkt')!
    const state = { d: 0 }
    const place = () => {
      const p = line.getPointAtLength(state.d)
      pkt.setAttribute('transform', `translate(${p.x} ${p.y})`)
    }
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.6 })
      .fromTo(state, { d: 0 }, { d: len, duration: 2.6, ease: 'power1.inOut', onUpdate: place })
      .to('#hero-reply', { autoAlpha: 1, duration: 0.2 })
      .to(state, { d: 0, duration: 2.6, ease: 'power1.inOut', onUpdate: place }, '+=0.4')
      .to('#hero-reply', { autoAlpha: 0, duration: 0.2 }, '<')
    gsap.from('.hn', { autoAlpha: 0, y: 14, stagger: 0.08, duration: 0.7, ease: 'power3.out', delay: 0.3 })
    gsap.from('.hl', { strokeDashoffset: 400, duration: 1.2, ease: 'power2.out', stagger: 0.12, delay: 0.2 })
  }, root.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <svg ref="root" class="topo" viewBox="0 0 700 360" role="img" aria-labelledby="topo-t">
    <title id="topo-t">Topología: PC-A, switch SW1, router R1 y un servidor en otra red.</title>
    <g data-speed="0.2" class="grid">
      <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r="1" />
      </pattern>
      <rect x="-40" y="-40" width="780" height="520" fill="url(#dots)" />
    </g>
    <g data-speed="0.5">
      <path id="hero-path" :d="path" fill="none" stroke="none" />
      <path
        v-for="(seg, i) in ['M70 250 L260 170', 'M260 170 L450 250', 'M450 250 L620 150']"
        :key="i"
        :d="seg"
        class="hl"
        stroke-dasharray="400"
        stroke-dashoffset="0"
      />
      <text x="140" y="196" class="cap">Fa0/1</text>
      <text x="356" y="196" class="cap">G0/0</text>
      <text x="530" y="226" class="cap">G0/1</text>
      <g id="hero-pkt">
        <rect x="-7" y="-7" width="14" height="14" class="pkt" />
      </g>
    </g>
    <g data-speed="1">
      <g v-for="n in nodes" :key="n.id" class="hn" :transform="`translate(${n.x} ${n.y})`">
        <circle v-if="n.shape === 'router'" r="26" :fill="n.color" />
        <rect v-else-if="n.shape === 'switch'" x="-34" y="-16" width="68" height="32" rx="8" :fill="n.color" />
        <rect v-else x="-22" y="-22" width="44" height="44" rx="10" :fill="n.color" />
        <path v-if="n.shape === 'router'" d="M-11 0h22M0 -11v22M-6 -6l12 12M6 -6l-12 12" class="glyph" />
        <path v-else-if="n.shape === 'switch'" d="M-18 -4h28l-5 -5M18 4h-28l5 5" class="glyph" />
        <path v-else d="M-10 -8h20v13h-20zM-5 9h10" class="glyph" />
        <text y="48" class="name">{{ n.label }}</text>
        <text y="64" class="ip">{{ n.ip }}</text>
      </g>
      <g id="hero-reply" class="reply" transform="translate(620 98)" opacity="0">
        <rect x="-70" y="-15" width="140" height="28" rx="14" />
        <text y="4">Echo Reply · 2 ms</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.topo {
  width: 100%;
  height: auto;
  overflow: visible;
}
.grid circle {
  fill: rgb(17 21 20 / 0.16);
}
.hl {
  stroke: var(--ink);
  stroke-width: 2;
  fill: none;
}
.cap {
  font: 500 10px var(--font-mono);
  fill: var(--mute);
}
.pkt {
  fill: var(--packet);
}
.glyph {
  stroke: var(--paper);
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.name {
  font: 600 13px var(--font-sans);
  text-anchor: middle;
  fill: var(--ink);
}
.ip {
  font: 500 10px var(--font-mono);
  text-anchor: middle;
  fill: var(--mute);
}
.reply rect {
  fill: var(--ink);
}
.reply text {
  font: 500 11px var(--font-mono);
  text-anchor: middle;
  fill: var(--paper);
}
</style>
