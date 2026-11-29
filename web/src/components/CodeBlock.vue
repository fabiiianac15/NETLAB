<script setup lang="ts">
import { ref } from 'vue'
import type { CommandLine } from '../content/types'

/** Bloque de comandos: cada línea con su explicación y un botón de copiar. */
const props = defineProps<{ lines: CommandLine[]; title?: string }>()
const copied = ref(false)
let timer = 0

async function copy() {
  try {
    await navigator.clipboard.writeText(props.lines.map((l) => l.cmd).join('\n'))
    copied.value = true
    clearTimeout(timer)
    timer = window.setTimeout(() => (copied.value = false), 1600)
  } catch {
    /* portapapeles no disponible */
  }
}
</script>

<template>
  <figure class="code">
    <figcaption>
      <span class="mono">{{ title ?? 'Comandos' }}</span>
      <button type="button" class="copy" :aria-label="copied ? 'Copiado' : 'Copiar comandos'" @click="copy">
        <span class="icons" aria-hidden="true">
          <svg :class="{ on: !copied }" width="14" height="14" viewBox="0 0 14 14"><rect x="4.5" y="4.5" width="7.5" height="7.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M9.5 2.5H3.5a1 1 0 0 0-1 1v6" fill="none" stroke="currentColor" stroke-width="1.4" /></svg>
          <svg :class="{ on: copied }" width="14" height="14" viewBox="0 0 14 14"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </span>
        <span class="mono">{{ copied ? 'copiado' : 'copiar' }}</span>
      </button>
    </figcaption>
    <ol>
      <li v-for="(l, i) in lines" :key="i">
        <code>{{ l.cmd }}</code>
        <span class="note">{{ l.note }}</span>
      </li>
    </ol>
  </figure>
</template>

<style scoped>
.code {
  margin: 0;
  border-radius: var(--r-md);
  background: var(--ink);
  color: var(--paper);
  overflow: hidden;
}
figcaption {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 6px 6px 18px;
  border-bottom: 1px solid var(--line-on-ink);
  color: var(--mute-on-ink);
}
.copy {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--paper);
  cursor: pointer;
  transition-property: background-color, transform;
  transition-duration: 150ms;
}
.copy:active {
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .copy:hover {
    background: var(--ink-3);
  }
}
.icons {
  position: relative;
  width: 14px;
  height: 14px;
}
.icons svg {
  position: absolute;
  inset: 0;
  opacity: 0;
  scale: 0.6;
  filter: blur(2px);
  transition: opacity 180ms var(--ease-out), scale 180ms var(--ease-out), filter 180ms var(--ease-out);
}
.icons svg.on {
  opacity: 1;
  scale: 1;
  filter: blur(0);
}
ol {
  list-style: none;
  margin: 0;
  padding: 8px 0;
  counter-reset: l;
}
li {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  column-gap: 8px;
  padding: 10px 18px;
  counter-increment: l;
}
li::before {
  content: counter(l);
  grid-row: span 2;
  font: 500 0.72rem var(--font-mono);
  color: var(--mute-on-ink);
  padding-top: 3px;
}
code {
  font-size: 0.92rem;
  color: #f6d48a;
  overflow-wrap: anywhere;
}
.note {
  font-size: 0.86rem;
  color: var(--mute-on-ink);
  margin-top: 2px;
}
</style>
