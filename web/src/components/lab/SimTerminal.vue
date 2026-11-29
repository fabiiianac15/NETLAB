<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { Device } from '../../sim/types'

export interface TermLine {
  id: number
  text: string
  kind: 'cmd' | 'out'
}

/**
 * Consola del equipo seleccionado. Los chips ejecutan comandos sin escribir;
 * también se puede teclear (↑/↓ recorre el historial).
 */
const props = defineProps<{
  devices: Device[]
  current: string
  lines: TermLine[]
  prompt: string
  chips: string[]
  busy: boolean
}>()
const emit = defineEmits<{ run: [cmd: string]; select: [id: string]; skip: [] }>()

const input = ref('')
const box = ref<HTMLElement>()
const field = ref<HTMLInputElement>()
const past: string[] = []
let cursor = -1

function submit(cmd = input.value) {
  if (props.busy || !cmd.trim()) return
  past.unshift(cmd)
  cursor = -1
  input.value = ''
  emit('run', cmd)
}
function key(e: KeyboardEvent) {
  if (e.key === 'ArrowUp' && past.length) {
    cursor = Math.min(past.length - 1, cursor + 1)
    input.value = past[cursor]
    e.preventDefault()
  } else if (e.key === 'ArrowDown') {
    cursor = Math.max(-1, cursor - 1)
    input.value = cursor < 0 ? '' : past[cursor]
    e.preventDefault()
  }
}

watch(
  () => props.lines.length,
  async () => {
    await nextTick()
    box.value?.scrollTo({ top: box.value.scrollHeight })
  },
)

defineExpose({ focus: () => field.value?.focus() })
</script>

<template>
  <section class="term" aria-label="Consola">
    <header class="tabs" role="tablist" aria-label="Equipo">
      <button
        v-for="d in devices"
        :key="d.id"
        type="button"
        role="tab"
        class="tab"
        :aria-selected="d.id === current"
        @click="emit('select', d.id)"
      >
        <span class="dot" :class="d.kind" aria-hidden="true" />{{ d.label }}
      </button>
    </header>

    <div ref="box" class="screen" data-lenis-prevent role="log" aria-live="polite" @click="field?.focus()">
      <p v-if="!lines.length" class="empty">Pulsa un comando de abajo o escribe uno.</p>
      <p v-for="l in lines" :key="l.id" :class="l.kind">{{ l.text || ' ' }}</p>
    </div>

    <div class="chips">
      <button v-for="c in chips" :key="c" type="button" class="chip-cmd" :disabled="busy" @click="submit(c)">{{ c }}</button>
    </div>

    <form class="line" @submit.prevent="submit()">
      <label :for="`cli-${current}`" class="pr">{{ prompt }}</label>
      <input
        :id="`cli-${current}`"
        ref="field"
        v-model="input"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        :placeholder="busy ? 'ejecutando…' : 'escribe un comando'"
        :disabled="busy"
        @keydown="key"
      />
      <button v-if="busy" type="button" class="skip" @click="emit('skip')">Saltar animación</button>
    </form>
  </section>
</template>

<style scoped>
.term {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  border-radius: var(--r-lg);
  background: var(--ink);
  color: var(--paper);
  overflow: hidden;
}
.tabs {
  display: flex;
  gap: 2px;
  padding: 6px;
  border-bottom: 1px solid var(--line-on-ink);
  overflow-x: auto;
  scrollbar-width: none;
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--mute-on-ink);
  font: 500 0.82rem var(--font-sans);
  white-space: nowrap;
  cursor: pointer;
  transition-property: background-color, color;
  transition-duration: 150ms;
}
.tab[aria-selected='true'] {
  background: var(--ink-3);
  color: var(--paper);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--host);
}
.dot.switch {
  background: var(--switch);
}
.dot.router {
  background: var(--router);
  border-radius: 50%;
}
.screen {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px;
  font: 400 0.8rem/1.55 var(--font-mono);
  font-variant-ligatures: none;
  cursor: text;
}
.screen p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.screen .cmd {
  color: #f6d48a;
  margin-top: 8px;
}
.screen .out {
  color: #d9ddd9;
}
.empty {
  color: var(--mute-on-ink);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
  border-top: 1px solid var(--line-on-ink);
}
.chip-cmd {
  min-height: 32px;
  padding: 0 11px;
  border: 1px solid var(--line-on-ink);
  border-radius: 8px;
  background: var(--ink-2);
  color: var(--paper);
  font: 500 0.76rem var(--font-mono);
  font-variant-ligatures: none;
  cursor: pointer;
  transition-property: background-color, border-color, transform;
  transition-duration: 150ms;
}
.chip-cmd:active:not(:disabled) {
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .chip-cmd:hover:not(:disabled) {
    border-color: #f6d48a;
  }
}
.chip-cmd:disabled {
  opacity: 0.4;
  cursor: default;
}
.line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px 0 16px;
  min-height: 46px;
  border-top: 1px solid var(--line-on-ink);
  font: 400 0.82rem var(--font-mono);
}
.pr {
  color: var(--router);
  white-space: nowrap;
}
.line input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--paper);
  font: inherit;
  font-variant-ligatures: none;
  outline: none;
}
.skip {
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: var(--ink-3);
  color: var(--paper);
  font: 500 0.76rem var(--font-sans);
  cursor: pointer;
}
</style>
