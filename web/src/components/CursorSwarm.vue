<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { finePointer, reducedMotion } from '../composables/useMotion'

/**
 * Enjambre de "paquetes" que persigue al cursor dentro de su contenedor.
 * Cada partícula sigue a la anterior (cadena) con algo de dispersión, como
 * tramas en broadcast buscando destino. Solo con puntero fino y sin reduced-motion.
 */
const props = withDefaults(defineProps<{ count?: number }>(), { count: 42 })

const canvas = ref<HTMLCanvasElement>()
let raf = 0
let cleanup: (() => void) | null = null

onMounted(() => {
  if (!finePointer || reducedMotion.value || !canvas.value) return
  const el = canvas.value
  const host = el.parentElement!
  const ctx = el.getContext('2d')!
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const css = getComputedStyle(document.documentElement)
  const palette = ['--packet', '--switch', '--router', '--host'].map((v) => css.getPropertyValue(v).trim())

  let w = 0
  let h = 0
  const resize = () => {
    const r = host.getBoundingClientRect()
    w = r.width
    h = r.height
    el.width = w * dpr
    el.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()

  const target = { x: w * 0.7, y: h * 0.5, inside: false }
  const parts = Array.from({ length: props.count }, (_, i) => ({
    x: target.x,
    y: target.y,
    vx: 0,
    vy: 0,
    size: 2 + (i % 4),
    color: palette[i % palette.length],
    phase: Math.random() * Math.PI * 2,
  }))
  let alpha = 0

  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect()
    target.x = e.clientX - r.left
    target.y = e.clientY - r.top
    target.inside = target.y >= 0 && target.y <= r.height
  }
  const onLeave = () => (target.inside = false)

  let t = 0
  const tick = () => {
    t += 0.016
    alpha += ((target.inside ? 1 : 0) - alpha) * 0.06
    ctx.clearRect(0, 0, w, h)
    if (alpha > 0.01) {
      parts.forEach((p, i) => {
        const lead = i === 0 ? target : parts[i - 1]
        // la cabeza sigue al cursor; el resto orbita ligeramente alrededor del anterior
        const ox = Math.cos(t * 2 + p.phase) * (i === 0 ? 0 : 7)
        const oy = Math.sin(t * 2.3 + p.phase) * (i === 0 ? 0 : 7)
        const k = i === 0 ? 0.22 : 0.3
        p.vx = (p.vx + (lead.x + ox - p.x) * k) * 0.55
        p.vy = (p.vy + (lead.y + oy - p.y) * k) * 0.55
        p.x += p.vx
        p.y += p.vy
        const fade = (1 - i / parts.length) * alpha
        ctx.globalAlpha = fade
        ctx.fillStyle = p.color
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
      })
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)

  const ro = new ResizeObserver(resize)
  ro.observe(host)
  window.addEventListener('pointermove', onMove, { passive: true })
  host.addEventListener('pointerleave', onLeave)
  cleanup = () => {
    ro.disconnect()
    window.removeEventListener('pointermove', onMove)
    host.removeEventListener('pointerleave', onLeave)
  }
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  cleanup?.()
})
</script>

<template>
  <canvas ref="canvas" class="swarm" aria-hidden="true" />
</template>

<style scoped>
.swarm {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 3;
}
</style>
