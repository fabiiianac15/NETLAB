<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'

/**
 * Sección fijada: al hacer scroll, cada capa añade su cabecera a los datos.
 * Las cabeceras son blobs bajo un filtro SVG "goo": al tocarse se funden como
 * gotas, que es literalmente lo que hace la encapsulación.
 */
const W = 600
// orden final de izquierda a derecha
const blocks = [
  { id: 'eth', label: 'ETH', x: 0, w: 84, color: 'var(--switch)' },
  { id: 'ip', label: 'IP', x: 84, w: 92, color: 'var(--router)' },
  { id: 'tcp', label: 'TCP', x: 176, w: 92, color: 'var(--host)' },
  { id: 'data', label: 'GET /index.html', x: 268, w: 270, color: 'var(--ink)' },
  { id: 'fcs', label: 'FCS', x: 538, w: 62, color: 'var(--switch)' },
]
const steps = [
  { name: 'Datos', layer: 'Aplicación', note: 'El navegador pide una página. Todavía no sabe nada de cables ni direcciones.' },
  { name: 'Segmento', layer: 'Transporte', note: 'TCP añade puertos de origen y destino (49152 → 80) y números de secuencia.' },
  { name: 'Paquete', layer: 'Red', note: 'IP añade origen 192.168.10.10 y destino del servidor. Viaja de extremo a extremo.' },
  { name: 'Trama', layer: 'Enlace', note: 'Ethernet añade MAC de destino del siguiente salto y un FCS para detectar errores.' },
  { name: 'Bits', layer: 'Física', note: 'La trama sale al medio como señales eléctricas, luz o radio.' },
]
const bits = '01000101 00000000 00000011 11000101 10110010 00110000 01000000 00000000 '

const section = ref<HTMLElement>()
const stage = ref<HTMLElement>()
const active = ref(0)
const scale = ref(1)
let ctx: gsap.Context | null = null

function fit() {
  if (stage.value) scale.value = Math.min(1, (stage.value.clientWidth - 8) / W)
}

onMounted(() => {
  fit()
  window.addEventListener('resize', fit)
  if (reducedMotion.value) {
    active.value = 3
    return
  }
  ctx = gsap.context(() => {
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: section.value,
        start: 'top top',
        end: '+=320%',
        pin: true,
        scrub: 0.8,
        onUpdate: (self) => (active.value = Math.min(4, Math.floor(self.progress * 5.0001))),
      },
    })
    // Estado inicial: solo los datos, centrados.
    gsap.set('[data-b="data"], [data-l="data"]', { x: -103 })
    gsap.set('[data-b="tcp"]', { x: -57, y: -150, scale: 0.3, autoAlpha: 0 })
    gsap.set('[data-b="ip"]', { y: 150, scale: 0.3, autoAlpha: 0 })
    gsap.set(['[data-b="eth"]', '[data-b="fcs"]'], { y: -150, scale: 0.3, autoAlpha: 0 })
    gsap.set('[data-l]:not([data-l="data"])', { autoAlpha: 0 })
    gsap.set('.bits', { autoAlpha: 0 })

    tl.to({}, { duration: 0.4 })
      // Transporte
      .to('[data-b="data"], [data-l="data"]', { x: -57, duration: 1 }, 'tcp')
      .to('[data-b="tcp"]', { y: 0, scale: 1, autoAlpha: 1, duration: 1 }, 'tcp')
      .to('[data-l="tcp"]', { autoAlpha: 1, x: -57, duration: 0.3 }, 'tcp+=0.8')
      // Red
      .to('[data-b="data"], [data-l="data"], [data-b="tcp"], [data-l="tcp"]', { x: 0, duration: 1 }, 'ip')
      .to('[data-b="ip"]', { y: 0, scale: 1, autoAlpha: 1, duration: 1 }, 'ip')
      .to('[data-l="ip"]', { autoAlpha: 1, duration: 0.3 }, 'ip+=0.8')
      // Enlace
      .to('[data-b="eth"], [data-b="fcs"]', { y: 0, scale: 1, autoAlpha: 1, duration: 1 }, 'eth')
      .to('[data-l="eth"], [data-l="fcs"]', { autoAlpha: 1, duration: 0.3 }, 'eth+=0.8')
      // Física: la trama se convierte en bits
      .to('.capsule', { autoAlpha: 0, scaleY: 0.15, duration: 0.8 }, 'bits')
      .to('.bits', { autoAlpha: 1, duration: 0.6 }, 'bits+=0.3')
      .fromTo('.bits-track', { xPercent: 0 }, { xPercent: -50, ease: 'none', duration: 1.2 }, 'bits+=0.3')
  }, section.value)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', fit)
  ctx?.revert()
})
</script>

<template>
  <section ref="section" class="encap" aria-labelledby="encap-title">
    <svg width="0" height="0" class="defs" aria-hidden="true">
      <filter id="goo" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
        <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
        <feComposite in="SourceGraphic" in2="goo" operator="atop" />
      </filter>
    </svg>

    <div class="wrap grid">
      <header class="copy">
        <p class="eyebrow">Módulo 2 · Encapsulación</p>
        <h2 id="encap-title">Cada capa envuelve<br /><span class="serif">a la anterior.</span></h2>
        <ol class="steps">
          <li v-for="(s, i) in steps" :key="s.name" :class="{ on: i === active, past: i < active }">
            <span class="mono tnum">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <strong>{{ s.name }}</strong> <span class="layer">{{ s.layer }}</span>
              <p>{{ s.note }}</p>
            </div>
          </li>
        </ol>
      </header>

      <div ref="stage" class="stage">
        <div class="frame" :style="{ width: W + 'px', transform: `scale(${scale})` }">
          <div class="capsule">
            <div class="goo">
              <span
                v-for="b in blocks"
                :key="b.id"
                class="blob"
                :data-b="b.id"
                :style="{ left: b.x + 'px', width: b.w + 'px', background: b.color }"
              />
            </div>
            <span
              v-for="b in blocks"
              :key="'l' + b.id"
              class="lbl"
              :class="{ data: b.id === 'data' }"
              :data-l="b.id"
              :style="{ left: b.x + 'px', width: b.w + 'px' }"
            >{{ b.label }}</span>
          </div>
          <div class="bits" aria-hidden="true">
            <div class="bits-track mono">{{ bits.repeat(4) }}</div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.encap {
  min-height: 100svh;
  display: flex;
  align-items: center;
  padding-block: 12vh;
  overflow: hidden;
}
.defs {
  position: absolute;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: clamp(32px, 5vw, 80px);
  align-items: center;
}
h2 {
  font-size: clamp(2.4rem, 5vw, 4.4rem);
  margin-block: 14px 36px;
}
.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;
}
.steps li {
  display: grid;
  grid-template-columns: 34px 1fr;
  gap: 8px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
  opacity: 0.38;
  transition: opacity 300ms var(--ease-out);
}
.steps li.past {
  opacity: 0.6;
}
.steps li.on {
  opacity: 1;
}
.steps .mono {
  padding-top: 4px;
  color: var(--mute);
}
.steps strong {
  font-weight: 600;
}
.layer {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--mute);
  margin-left: 6px;
}
.steps p {
  font-size: 0.92rem;
  color: var(--mute);
  max-width: 44ch;
  overflow: hidden;
  max-height: 0;
  transition: max-height 380ms var(--ease-out);
}
.steps li.on p {
  max-height: 6em;
  margin-top: 4px;
}
.stage {
  position: relative;
  min-height: 420px;
  min-width: 0;
}
.frame {
  position: absolute;
  left: 50%;
  top: 50%;
  height: 120px;
  margin-left: -300px;
  margin-top: -60px;
  transform-origin: center;
}
.capsule {
  position: absolute;
  inset: 0;
  transform-origin: center;
}
.goo {
  position: absolute;
  inset: 0;
  filter: url(#goo);
}
.blob,
.lbl {
  position: absolute;
  top: 0;
  height: 120px;
}
.blob {
  border-radius: 60px;
  will-change: transform;
}
.lbl {
  display: grid;
  place-items: center;
  font-family: var(--font-mono);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--paper);
  pointer-events: none;
}
.lbl.data {
  font-weight: 500;
}
.bits {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
}
.bits-track {
  white-space: nowrap;
  font-size: 1.3rem;
  color: var(--ink);
}

@media (max-width: 880px) {
  .grid {
    grid-template-columns: 1fr;
  }
  .stage {
    min-height: 180px;
    order: -1;
  }
  h2 {
    margin-bottom: 20px;
  }
  .steps li:not(.on) p {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bits {
    display: none;
  }
}
</style>
