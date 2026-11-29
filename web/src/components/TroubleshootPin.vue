<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap, ScrollTrigger } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'
import type { Phase } from '../content/types'

/**
 * 1) Ink fill: la tinta se expande desde el centro y convierte la página en noche.
 * 2) Pinned scroll horizontal: las 8 fases del método avanzan con el scroll vertical,
 *    y un paquete recorre la línea de progreso.
 */
defineProps<{ phases: Phase[] }>()

const section = ref<HTMLElement>()
const ink = ref<HTMLElement>()
const track = ref<HTMLElement>()
let ctx: gsap.Context | null = null

onMounted(() => {
  if (reducedMotion.value) return
  ctx = gsap.context(() => {
    gsap.fromTo(
      ink.value!,
      { clipPath: 'circle(0% at 50% 100%)' },
      {
        clipPath: 'circle(150% at 50% 100%)',
        ease: 'none',
        scrollTrigger: { trigger: section.value, start: 'top bottom', end: 'top top', scrub: true },
      },
    )

    const distance = () => track.value!.scrollWidth - window.innerWidth
    const tween = gsap.to(track.value!, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section.value,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    })
    gsap.fromTo('.ts-packet', { left: '0%' }, { left: '100%', ease: 'none', scrollTrigger: { trigger: section.value, start: 'top top', end: () => `+=${distance()}`, scrub: 0.6 } })

    // cada tarjeta se "enciende" cuando entra en el centro
    gsap.utils.toArray<HTMLElement>('.ts-card').forEach((card) => {
      ScrollTrigger.create({
        trigger: card,
        containerAnimation: tween,
        start: 'left 70%',
        end: 'right 30%',
        toggleClass: 'lit',
      })
    })
  }, section.value)
})

onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <section ref="section" class="ts" data-dark aria-labelledby="ts-title">
    <div ref="ink" class="ink-bg" aria-hidden="true" />
    <div class="ts-inner">
      <header class="wrap head">
        <p class="eyebrow">Modo Troubleshooting</p>
        <h2 id="ts-title">Síntoma, hipótesis, prueba.<br /><span class="serif">Nunca al revés.</span></h2>
        <div class="rail" aria-hidden="true"><span class="ts-packet" /></div>
      </header>
      <ol ref="track" class="track">
        <li v-for="p in phases" :key="p.n" class="ts-card">
          <span class="num mono tnum">{{ String(p.n).padStart(2, '0') }}</span>
          <h3>{{ p.name }}</h3>
          <p class="q">{{ p.question }}</p>
          <p class="ev mono">{{ p.evidence }}</p>
        </li>
        <li class="ts-end">
          <p>Cada laboratorio tiene <span class="serif">una</span> causa raíz verificable y una solución reproducible.</p>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.ts {
  position: relative;
  color: var(--paper);
  overflow: hidden;
}
.ink-bg {
  position: absolute;
  inset: 0;
  background: var(--ink);
  z-index: 0;
}
.ts-inner {
  position: relative;
  z-index: 1;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6vh;
  padding-block: 10vh;
}
.head .eyebrow {
  color: var(--mute-on-ink);
}
h2 {
  font-size: clamp(2.4rem, 5vw, 4.6rem);
  margin-top: 14px;
}
.rail {
  position: relative;
  height: 1px;
  margin-top: 40px;
  background: var(--line-on-ink);
}
.ts-packet {
  position: absolute;
  top: -4px;
  left: 0;
  width: 9px;
  height: 9px;
  background: var(--packet);
  translate: -50% 0;
  box-shadow: 0 0 18px var(--packet);
}
.track {
  display: flex;
  gap: 20px;
  margin: 0;
  padding: 0 var(--gutter);
  list-style: none;
  width: max-content;
  will-change: transform;
}
.ts-card {
  position: relative;
  width: clamp(260px, 26vw, 340px);
  min-height: 320px;
  padding: 28px;
  border: 1px solid var(--line-on-ink);
  border-radius: var(--r-lg);
  background: var(--ink-2);
  display: flex;
  flex-direction: column;
  transition-property: border-color, background-color, transform;
  transition-duration: 400ms;
  transition-timing-function: var(--ease-out);
}
.ts-card.lit {
  border-color: rgb(229 72 44 / 0.6);
  background: var(--ink-3);
  transform: translateY(-6px);
}
.num {
  color: var(--packet);
  font-size: 0.8rem;
}
.ts-card h3 {
  font-size: 2rem;
  margin-block: auto 12px;
  padding-top: 60px;
}
.q {
  font-size: 1.02rem;
  color: var(--paper);
  margin-bottom: 18px;
}
.ev {
  color: var(--mute-on-ink);
  padding-top: 14px;
  border-top: 1px dashed var(--line-on-ink);
}
.ts-end {
  width: clamp(280px, 34vw, 460px);
  display: flex;
  align-items: flex-end;
  padding: 28px;
  font-size: clamp(1.4rem, 2.2vw, 2rem);
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.ts-end .serif {
  color: var(--packet);
}

@media (prefers-reduced-motion: reduce) {
  .track {
    width: auto;
    flex-wrap: wrap;
  }
}
</style>
