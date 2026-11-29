<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Draggable, gsap } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'
import type { Lab } from '../content/types'

/**
 * Mesa de trabajo con tarjetas de laboratorio arrastrables (con inercia).
 * Un clic sin arrastre abre el laboratorio; el teclado usa el enlace normal.
 */
const props = defineProps<{ labs: Lab[] }>()
const router = useRouter()

const bench = ref<HTMLElement>()
const cards = ref<HTMLElement[]>([])
let draggables: Draggable[] = []
let z = 10

const toolLabel: Record<Lab['tool'], string> = {
  'packet-tracer': 'Packet Tracer',
  wireshark: 'Wireshark',
  terminal: 'Terminal',
}
const toolColor: Record<Lab['tool'], string> = {
  'packet-tracer': 'var(--switch)',
  wireshark: 'var(--host)',
  terminal: 'var(--router)',
}

// posiciones de reposo (porcentajes del banco) y rotación, deterministas
const rest = [
  { x: 0.04, y: 0.1, r: -6 },
  { x: 0.24, y: 0.34, r: 4 },
  { x: 0.46, y: 0.06, r: -2 },
  { x: 0.62, y: 0.4, r: 7 },
  { x: 0.76, y: 0.12, r: -5 },
]

function layout() {
  const b = bench.value
  if (!b) return
  const narrow = b.clientWidth < 720
  cards.value.forEach((el, i) => {
    const p = rest[i % rest.length]
    const maxX = b.clientWidth - el.offsetWidth
    const maxY = b.clientHeight - el.offsetHeight
    const x = narrow ? (i % 2) * Math.max(0, maxX) * 0.9 + 4 : p.x * maxX * 1.15
    const y = narrow ? i * ((maxY - 10) / Math.max(1, props.labs.length - 1)) : p.y * maxY * 1.4
    gsap.set(el, { x: Math.min(maxX, x), y: Math.min(maxY, y), rotation: p.r })
  })
}

function setup() {
  draggables.forEach((d) => d.kill())
  layout()
  if (reducedMotion.value) return
  draggables = Draggable.create(cards.value, {
    type: 'x,y',
    bounds: bench.value,
    inertia: true,
    edgeResistance: 0.75,
    zIndexBoost: false,
    minimumMovement: 6,
    onPress(this: Draggable) {
      gsap.set(this.target, { zIndex: ++z })
      gsap.to(this.target, { scale: 1.04, rotation: 0, boxShadow: '0 30px 60px -20px rgb(17 21 20 / 0.45)', duration: 0.25, ease: 'power3.out' })
    },
    onRelease(this: Draggable) {
      gsap.to(this.target, { scale: 1, boxShadow: 'var(--shadow-card)', duration: 0.4, ease: 'power3.out' })
    },
    onDrag(this: Draggable) {
      gsap.to(this.target, { rotation: gsap.utils.clamp(-10, 10, this.deltaX * 0.8), duration: 0.3 })
    },
    onClick(this: Draggable) {
      const slug = (this.target as HTMLElement).dataset.slug
      if (slug) router.push(`/laboratorio/${slug}`)
    },
  })
}

onMounted(async () => {
  await nextTick()
  setup()
  window.addEventListener('resize', layout)
})
watch(() => props.labs, async () => {
  await nextTick()
  setup()
})
onBeforeUnmount(() => {
  draggables.forEach((d) => d.kill())
  window.removeEventListener('resize', layout)
})
</script>

<template>
  <div ref="bench" class="bench">
    <article
      v-for="lab in labs"
      :key="lab.slug"
      ref="cards"
      class="card"
      :data-slug="lab.slug"
      :style="{ '--dot': toolColor[lab.tool] }"
    >
      <header>
        <span class="chip">{{ toolLabel[lab.tool] }}</span>
        <span class="mono code">{{ lab.code }}</span>
      </header>
      <h3>{{ lab.title }}</h3>
      <p>{{ lab.objective }}</p>
      <footer>
        <span class="mono kind">{{ lab.kind }}</span>
        <RouterLink :to="`/laboratorio/${lab.slug}`" class="open" @click.stop>Abrir<span class="sr-only"> {{ lab.title }}</span></RouterLink>
      </footer>
    </article>
    <p class="hint mono" aria-hidden="true">arrastra las tarjetas ↔</p>
  </div>
</template>

<style scoped>
.bench {
  position: relative;
  height: clamp(560px, 70vh, 680px);
  border: 1px dashed rgb(17 21 20 / 0.22);
  border-radius: 28px;
  background:
    radial-gradient(circle at 1px 1px, rgb(17 21 20 / 0.14) 1px, transparent 0) 0 0 / 22px 22px,
    var(--paper-2);
  overflow: hidden;
  touch-action: pan-y;
}
.card {
  position: absolute;
  top: 0;
  left: 0;
  width: min(300px, 76vw);
  padding: 20px;
  border-radius: var(--r-md);
  background: var(--paper);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-card);
  cursor: grab;
  user-select: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.card:active {
  cursor: grabbing;
}
header,
footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.code {
  color: var(--mute);
}
h3 {
  font-size: 1.35rem;
  letter-spacing: -0.02em;
  margin-top: 26px;
}
.card p {
  font-size: 0.9rem;
  color: var(--mute);
}
footer {
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.kind {
  text-transform: uppercase;
  color: var(--mute);
}
.open {
  position: relative;
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
}
.open::after {
  content: '';
  position: absolute;
  inset: -12px -14px;
}
.hint {
  position: absolute;
  right: 20px;
  bottom: 14px;
  margin: 0;
  color: var(--mute);
}
</style>
