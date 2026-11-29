<script setup lang="ts">
import { computed, ref } from 'vue'
import LabDeck from '../components/LabDeck.vue'
import { useContent } from '../composables/useContent'
import { useProgress } from '../composables/useProgress'
import type { Lab } from '../content/types'

const content = useContent()
const { state } = useProgress()
const tool = ref<'all' | Lab['tool']>('all')
const tools = [
  { id: 'all', label: 'Todos' },
  { id: 'packet-tracer', label: 'Packet Tracer' },
  { id: 'wireshark', label: 'Wireshark' },
] as const
const labs = computed(() => content.value.labs.filter((l) => tool.value === 'all' || l.tool === tool.value))
</script>

<template>
  <div class="labs wrap">
    <header class="head">
      <p class="eyebrow">Laboratorios</p>
      <h1>Practica con<br /><span class="serif">evidencia.</span></h1>
      <div class="filters" role="group" aria-label="Filtrar por herramienta">
        <button v-for="t in tools" :key="t.id" type="button" class="f" :aria-pressed="tool === t.id" @click="tool = t.id">
          {{ t.label }}
        </button>
      </div>
    </header>

    <LabDeck :labs="labs" />

    <h2 class="list-title">Todos los laboratorios</h2>
    <ul class="list">
      <li v-for="l in labs" :key="l.slug">
        <RouterLink :to="`/laboratorio/${l.slug}`" class="row">
          <span class="mono code">{{ l.code }}</span>
          <span class="t">{{ l.title }}</span>
          <span class="mono kind">{{ l.kind }}</span>
          <span class="mono st">{{ state.labs[l.slug]?.solved ? 'resuelto' : '—' }}</span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.labs {
  padding-block: 140px 120px;
}
.head {
  margin-bottom: 40px;
}
h1 {
  font-size: clamp(3rem, 8vw, 7rem);
  letter-spacing: -0.05em;
  margin-top: 16px;
}
h1 .serif {
  color: var(--packet);
}
.filters {
  display: inline-flex;
  gap: 4px;
  margin-top: 28px;
  padding: 4px;
  border-radius: 999px;
  box-shadow: inset 0 0 0 1px var(--line);
}
.f {
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font: inherit;
  font-size: 0.9rem;
  color: var(--mute);
  cursor: pointer;
  transition-property: background-color, color;
  transition-duration: 160ms;
}
.f[aria-pressed='true'] {
  background: var(--ink);
  color: var(--paper);
}
.list-title {
  font-size: 1.6rem;
  margin-block: 72px 16px;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  display: grid;
  grid-template-columns: 120px 1fr 120px 90px;
  gap: 16px;
  align-items: center;
  min-height: 60px;
  border-top: 1px solid var(--line);
  text-decoration: none;
  transition: padding-left 220ms var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .row:hover {
    padding-left: 10px;
  }
}
.code,
.kind,
.st {
  color: var(--mute);
}
@media (max-width: 700px) {
  .row {
    grid-template-columns: 1fr;
    gap: 2px;
    padding-block: 12px;
  }
  .kind,
  .st {
    display: none;
  }
}
</style>
