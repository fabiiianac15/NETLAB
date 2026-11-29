<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useContent } from '../composables/useContent'
import { useProgress } from '../composables/useProgress'

const content = useContent()
const { state } = useProgress()
const done = computed(() => content.value.lessons.filter((l) => state.lessons[l.slug]).length)

// La cabecera se vuelve oscura cuando pasa por encima de una sección [data-dark]
const dark = ref(false)
let raf = 0
function probe() {
  raf = 0
  const hit = document.elementsFromPoint(window.innerWidth / 2, 36)
  dark.value = hit.some((el) => el.closest('[data-dark]'))
}
const onScroll = () => (raf ||= requestAnimationFrame(probe))
onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  probe()
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

const links = [
  { to: '/ruta', label: 'Ruta' },
  { to: '/laboratorios', label: 'Laboratorios' },
  { to: '/glosario', label: 'Glosario' },
]
</script>

<template>
  <header class="site" :class="{ dark }">
    <div class="wrap bar">
      <RouterLink to="/" class="logo" aria-label="NETLAB, inicio">
        <span class="mark" aria-hidden="true"><i /><i /><i /></span>
        <span class="word">NETLAB</span>
      </RouterLink>
      <nav aria-label="Principal">
        <RouterLink v-for="l in links" :key="l.to" :to="l.to" class="nav">{{ l.label }}</RouterLink>
      </nav>
      <RouterLink to="/ruta" class="progress mono tnum" :aria-label="`Progreso: ${done} de ${content.lessons.length} lecciones`">
        <span class="meter" aria-hidden="true"><span :style="{ width: (done / content.lessons.length) * 100 + '%' }" /></span>
        {{ done }}/{{ content.lessons.length }}
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.site {
  position: fixed;
  inset: 0 0 auto;
  z-index: 50;
  pointer-events: none;
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 14px;
}
.bar > * {
  pointer-events: auto;
}
.logo,
nav,
.progress {
  height: 44px;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: rgb(238 236 229 / 0.78);
  backdrop-filter: blur(14px) saturate(1.4);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  box-shadow: 0 0 0 1px var(--line), 0 6px 20px -10px rgb(17 21 20 / 0.3);
}
.logo {
  gap: 10px;
  padding: 0 16px 0 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  font-size: 0.86rem;
  text-decoration: none;
}
.mark {
  display: grid;
  grid-template-columns: repeat(3, 6px);
  gap: 2px;
}
.mark i {
  height: 6px;
}
.mark i:nth-child(1) { background: var(--host); }
.mark i:nth-child(2) { background: var(--switch); }
.mark i:nth-child(3) { background: var(--packet); }
nav {
  padding: 4px;
  gap: 2px;
}
.nav {
  height: 36px;
  display: inline-flex;
  align-items: center;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 0.9rem;
  text-decoration: none;
  color: var(--mute);
  transition-property: background-color, color;
  transition-duration: 160ms;
}
.nav.router-link-active {
  background: var(--ink);
  color: var(--paper);
}
@media (hover: hover) and (pointer: fine) {
  .nav:not(.router-link-active):hover {
    color: var(--ink);
  }
}
.progress {
  gap: 10px;
  padding: 0 16px;
  text-decoration: none;
}
.meter {
  width: 48px;
  height: 4px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
}
.meter span {
  display: block;
  height: 100%;
  background: var(--switch);
  transition: width 500ms var(--ease-out);
}
.logo,
nav,
.progress,
.nav {
  transition-property: background-color, color, box-shadow;
  transition-duration: 300ms;
  transition-timing-function: var(--ease-out);
}
.dark .logo,
.dark nav,
.dark .progress {
  background: rgb(28 34 32 / 0.72);
  color: var(--paper);
  box-shadow: 0 0 0 1px var(--line-on-ink), 0 6px 20px -10px rgb(0 0 0 / 0.5);
}
.dark .nav {
  color: var(--mute-on-ink);
}
.dark .nav.router-link-active {
  background: var(--paper);
  color: var(--ink);
}
.dark .meter {
  background: var(--line-on-ink);
}
@media (max-width: 640px) {
  .progress .meter { display: none; }
  .nav { padding: 0 10px; font-size: 0.84rem; }
  .logo { padding-right: 12px; }
}
@media (max-width: 480px) {
  .progress { display: none; }
  .word { display: none; }
  .logo { padding: 0 14px; }
  .nav { padding: 0 9px; }
}
</style>
