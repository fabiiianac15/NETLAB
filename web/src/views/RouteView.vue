<script setup lang="ts">
import { computed } from 'vue'
import { useContent } from '../composables/useContent'
import { useProgress } from '../composables/useProgress'
import TextReveal from '../components/TextReveal.vue'

const content = useContent()
const { state } = useProgress()

const byLevel = computed(() =>
  content.value.levels.map((lv) => ({
    ...lv,
    lessons: content.value.lessons.filter((l) => l.level === lv.n),
  })),
)
const nextLesson = computed(() => content.value.lessons.find((l) => !state.lessons[l.slug]))
</script>

<template>
  <div class="route wrap">
    <header class="head">
      <p class="eyebrow">Mapa de aprendizaje</p>
      <h1>La ruta.</h1>
      <TextReveal class="sub" text="El primer curso cubre *fundamentos*, Ethernet e IPv4. Los niveles siguientes se desbloquean con nuevos módulos." />
      <RouterLink v-if="nextLesson" :to="`/leccion/${nextLesson.slug}`" class="next">
        <span class="mono">Continuar</span>
        <strong>{{ nextLesson.title }}</strong>
        <span class="mono tnum">{{ nextLesson.minutes }} min</span>
      </RouterLink>
    </header>

    <ol class="map">
      <li v-for="lv in byLevel" :key="lv.n" class="level" :class="{ empty: !lv.lessons.length }">
        <div class="node" aria-hidden="true"><span class="tnum">{{ lv.n }}</span></div>
        <div class="lv-main">
          <h2>{{ lv.title }}</h2>
          <p class="mods">{{ lv.modules }}</p>
          <ul v-if="lv.lessons.length" class="lessons">
            <li v-for="l in lv.lessons" :key="l.slug">
              <RouterLink :to="`/leccion/${l.slug}`" class="lesson" :class="{ done: state.lessons[l.slug] }">
                <span class="check" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5 5.5-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                </span>
                <span class="mono tnum ord">L{{ l.order }}</span>
                <span class="t">{{ l.title }}</span>
                <span class="mono tnum min">{{ l.minutes }} min</span>
                <span v-if="state.lessons[l.slug]" class="sr-only">(completada)</span>
              </RouterLink>
            </li>
          </ul>
          <p v-else class="soon mono">Próximamente · {{ lv.outcome }}</p>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.route {
  padding-block: 140px 120px;
}
.head {
  max-width: 820px;
  margin-bottom: 72px;
}
h1 {
  font-size: clamp(3.4rem, 9vw, 8rem);
  letter-spacing: -0.05em;
  margin-top: 16px;
}
.sub {
  margin-top: 20px;
  font-size: clamp(1.3rem, 2.2vw, 1.8rem);
  line-height: 1.25;
  letter-spacing: -0.015em;
}
.next {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 18px;
  margin-top: 36px;
  padding: 18px 22px;
  border-radius: var(--r-md);
  background: var(--ink);
  color: var(--paper);
  text-decoration: none;
  transition-property: transform;
  transition-duration: 160ms;
}
.next:active {
  transform: scale(0.99);
}
.next .mono {
  color: var(--mute-on-ink);
}
.map {
  list-style: none;
  margin: 0;
  padding: 0;
  position: relative;
}
.map::before {
  content: '';
  position: absolute;
  left: 23px;
  top: 24px;
  bottom: 24px;
  width: 2px;
  background: var(--line);
}
.level {
  position: relative;
  display: grid;
  grid-template-columns: 48px 1fr;
  gap: 24px;
  padding-bottom: 44px;
}
.node {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--paper);
  font-weight: 600;
}
.level.empty .node {
  background: var(--paper);
  color: var(--mute);
  box-shadow: inset 0 0 0 2px var(--line);
}
h2 {
  font-size: clamp(1.5rem, 2.6vw, 2.2rem);
  padding-top: 8px;
}
.level.empty h2 {
  color: var(--mute);
}
.mods {
  margin-top: 6px;
  color: var(--mute);
}
.lessons {
  list-style: none;
  margin: 18px 0 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.lesson {
  display: grid;
  grid-template-columns: 24px 36px 1fr auto;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 18px 8px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--paper);
  text-decoration: none;
  transition-property: border-color, transform;
  transition-duration: 160ms;
  transition-timing-function: var(--ease-out);
}
.lesson:active {
  transform: scale(0.99);
}
@media (hover: hover) and (pointer: fine) {
  .lesson:hover {
    border-color: var(--ink);
  }
}
.check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  box-shadow: inset 0 0 0 1.5px var(--line);
  color: transparent;
}
.lesson.done .check {
  background: var(--switch);
  box-shadow: none;
  color: var(--paper);
}
.ord,
.min {
  color: var(--mute);
}
.soon {
  margin-top: 10px;
  color: var(--mute);
}
@media (max-width: 600px) {
  .lesson {
    grid-template-columns: 24px 1fr;
  }
  .ord,
  .min {
    display: none;
  }
  .next {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
