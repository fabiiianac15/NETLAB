<script setup lang="ts">
import { ref } from 'vue'

/**
 * Enlace con "ink fill": al entrar el puntero, una gota de tinta nace en el punto
 * exacto de entrada y llena el botón; al salir, se retira hacia donde salió.
 * Usa transiciones CSS (interrumpibles), no keyframes.
 */
defineProps<{ to: string; variant?: 'dark' | 'light' }>()

const x = ref('50%')
const y = ref('50%')

function track(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  x.value = `${e.clientX - r.left}px`
  y.value = `${e.clientY - r.top}px`
}
</script>

<template>
  <RouterLink

    :to="to"
    class="ink"
    :class="variant === 'light' ? 'ink--light' : ''"
    :style="{ '--x': x, '--y': y }"
    @pointerenter="track"
    @pointerleave="track"
  >
    <span class="blot" aria-hidden="true" />
    <span class="label"><slot /></span>
    <svg class="arrow" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 7h10M8 3l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </RouterLink>
</template>

<style scoped>
.ink {
  --bg: var(--ink);
  --fg: var(--paper);
  --fill: var(--packet);
  --fill-fg: var(--paper);
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 0 24px 0 26px;
  border-radius: 999px;
  background: var(--bg);
  color: var(--fg);
  font-weight: 500;
  text-decoration: none;
  transition-property: transform, color;
  transition-duration: 160ms, 300ms;
  transition-timing-function: var(--ease-out);
}
.ink--light {
  --bg: var(--paper);
  --fg: var(--ink);
}
.ink:active {
  transform: scale(0.97);
}
.blot {
  position: absolute;
  left: var(--x);
  top: var(--y);
  width: 260%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--fill);
  translate: -50% -50%;
  scale: 0;
  z-index: -1;
  transition: scale 520ms var(--ease-out);
}
.arrow {
  transition: translate 260ms var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .ink:hover .blot {
    scale: 1;
  }
  .ink:hover {
    color: var(--fill-fg);
  }
  .ink:hover .arrow {
    translate: 3px 0;
  }
}
</style>
