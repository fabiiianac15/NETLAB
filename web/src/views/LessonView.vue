<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CodeBlock from '../components/CodeBlock.vue'
import LessonDiagram from '../components/LessonDiagram.vue'
import QuizCard from '../components/QuizCard.vue'
import InkLink from '../components/InkLink.vue'
import { useContent } from '../composables/useContent'
import { useProgress } from '../composables/useProgress'
import { lenis, ScrollTrigger } from '../lib/scroll'

const props = defineProps<{ slug: string }>()
const content = useContent()
const progress = useProgress()

const idx = computed(() => content.value.lessons.findIndex((l) => l.slug === props.slug))
const lesson = computed(() => content.value.lessons[idx.value])
const prev = computed(() => content.value.lessons[idx.value - 1])
const next = computed(() => content.value.lessons[idx.value + 1])
const levelName = computed(() => content.value.levels.find((l) => l.n === lesson.value?.level)?.title)
const done = computed(() => Boolean(lesson.value && progress.state.lessons[lesson.value.slug]))

const sections = [
  { id: 'objetivo', label: 'Qué vas a aprender' },
  { id: 'concepto', label: 'Explicación' },
  { id: 'visual', label: 'Visualización' },
  { id: 'ejemplo', label: 'Ejemplo guiado' },
  { id: 'practica', label: 'Práctica' },
  { id: 'reto', label: 'Reto' },
  { id: 'comprobacion', label: 'Comprobación' },
  { id: 'resumen', label: 'Resumen' },
]
const current = ref('objetivo')
const prediction = ref('')
const correct = ref(0)
let triggers: ScrollTrigger[] = []

watch(lesson, (l) => {
  if (l) document.title = `${l.title} · NETLAB`
}, { immediate: true })

function go(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: -100 })
  else el.scrollIntoView({ behavior: 'smooth' })
}

function onAnswered(ok: boolean) {
  if (ok) correct.value++
}

onMounted(async () => {
  await nextTick()
  triggers = sections.map((s) =>
    ScrollTrigger.create({
      trigger: `#${s.id}`,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: (self) => self.isActive && (current.value = s.id),
    }),
  )
})
onBeforeUnmount(() => triggers.forEach((t) => t.kill()))

const step = computed(() => sections.findIndex((s) => s.id === current.value) + 1)
</script>

<template>
  <div v-if="lesson" class="lesson wrap">
    <header class="top">
      <nav class="crumbs mono" aria-label="Migas de pan">
        <RouterLink to="/ruta">Ruta</RouterLink> <span aria-hidden="true">/</span> {{ levelName }}
      </nav>
      <h1>{{ lesson.title }}</h1>
      <div class="meta">
        <span class="chip" style="--dot: var(--switch)">Lección {{ lesson.order }}</span>
        <span class="chip tnum">{{ lesson.minutes }} min</span>
        <span v-if="done" class="chip" style="--dot: var(--switch)">Completada</span>
      </div>
    </header>

    <div class="layout">
      <aside class="toc" aria-label="Contenido de la lección">
        <p class="mono tnum count">Paso {{ step }} de {{ sections.length }}</p>
        <div class="bar" aria-hidden="true"><span :style="{ transform: `scaleX(${step / sections.length})` }" /></div>
        <ol>
          <li v-for="(s, i) in sections" :key="s.id">
            <a :href="`#${s.id}`" :class="{ on: current === s.id }" :aria-current="current === s.id ? 'step' : undefined" @click.prevent="go(s.id)">
              <span class="mono tnum">{{ i + 1 }}</span>{{ s.label }}
            </a>
          </li>
        </ol>
      </aside>

      <article class="body">
        <section id="objetivo" class="block goal">
          <p class="eyebrow">Qué vas a aprender</p>
          <p class="goal-text">{{ lesson.goal }}</p>
        </section>

        <section id="concepto" class="block">
          <h2>Explicación</h2>
          <p v-for="(p, i) in lesson.explanation" :key="i">{{ p }}</p>
          <aside class="analogy">
            <span class="mono">Analogía</span>
            <p>{{ lesson.analogy }}</p>
          </aside>
        </section>

        <section id="visual" class="block">
          <h2>Visualización</h2>
          <LessonDiagram :kind="lesson.diagram" />
        </section>

        <section id="ejemplo" class="block">
          <h2>Ejemplo guiado</h2>
          <CodeBlock :lines="lesson.example.lines" :title="lesson.example.title" />
        </section>

        <section id="practica" class="block">
          <h2>Práctica</h2>
          <ol class="steps">
            <li v-for="(s, i) in lesson.practice" :key="i">{{ s }}</li>
          </ol>
        </section>

        <section id="reto" class="block challenge">
          <h2>Reto</h2>
          <p class="ch">{{ lesson.challenge }}</p>
          <label class="mono" for="prediction">Tu predicción (se guarda solo en esta sesión)</label>
          <textarea id="prediction" v-model="prediction" rows="3" placeholder="Creo que ocurrirá… porque…" />
        </section>

        <section id="comprobacion" class="block">
          <h2>Comprobación</h2>
          <ul class="checks">
            <li v-for="(c, i) in lesson.check" :key="i">{{ c }}</li>
          </ul>
          <QuizCard v-for="(q, i) in lesson.quiz" :key="lesson.slug + i" :q="q" :index="i" @answered="onAnswered" />
        </section>

        <section id="resumen" class="block">
          <h2>Resumen</h2>
          <ul class="summary">
            <li v-for="(s, i) in lesson.summary" :key="i">{{ s }}</li>
          </ul>
          <button type="button" class="btn done-btn" :disabled="done" @click="progress.completeLesson(lesson.slug)">
            {{ done ? 'Lección completada' : 'Marcar como completada' }}
          </button>
        </section>

        <nav class="pager" aria-label="Lecciones">
          <RouterLink v-if="prev" :to="`/leccion/${prev.slug}`" class="pg">
            <span class="mono">Anterior</span>{{ prev.title }}
          </RouterLink>
          <span v-else />
          <InkLink v-if="next" :to="`/leccion/${next.slug}`">Siguiente: {{ next.title }}</InkLink>
          <InkLink v-else to="/laboratorios">Ir a los laboratorios</InkLink>
        </nav>
      </article>
    </div>
  </div>
  <div v-else class="wrap missing">
    <h1>Lección no encontrada</h1>
    <RouterLink to="/ruta" class="btn">Volver a la ruta</RouterLink>
  </div>
</template>

<style scoped>
.lesson {
  padding-block: 130px 100px;
}
.crumbs {
  color: var(--mute);
}
.crumbs a {
  color: var(--ink);
}
h1 {
  font-size: clamp(2.4rem, 5.4vw, 4.8rem);
  margin-block: 18px 20px;
  max-width: 18ch;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.layout {
  display: grid;
  grid-template-columns: 240px minmax(0, 720px);
  gap: clamp(32px, 6vw, 96px);
  margin-top: 64px;
}
.toc {
  position: sticky;
  top: 90px;
  align-self: start;
}
.count {
  color: var(--mute);
}
.bar {
  height: 3px;
  margin-block: 10px 16px;
  background: var(--line);
  border-radius: 2px;
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--packet);
  transform-origin: left;
  transition: transform 400ms var(--ease-out);
}
.toc ol {
  list-style: none;
  margin: 0;
  padding: 0;
}
.toc a {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 40px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 0.92rem;
  color: var(--mute);
  text-decoration: none;
  transition-property: color, background-color;
  transition-duration: 160ms;
}
.toc a .mono {
  width: 14px;
}
.toc a.on {
  color: var(--ink);
  background: var(--paper-2);
}
.block {
  padding-bottom: 56px;
  margin-bottom: 56px;
  border-bottom: 1px solid var(--line);
  display: grid;
  gap: 16px;
}
.block h2 {
  font-size: 1.9rem;
  margin-bottom: 4px;
}
.goal-text {
  font-size: clamp(1.5rem, 2.6vw, 2.1rem);
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.analogy {
  padding: 18px 20px;
  border-left: 3px solid var(--router);
  background: rgb(217 154 18 / 0.08);
  border-radius: 0 12px 12px 0;
}
.analogy .mono {
  color: var(--mute);
}
.analogy p {
  margin-top: 6px;
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 1.3rem;
  line-height: 1.3;
}
.steps,
.checks,
.summary {
  margin: 0;
  padding-left: 1.2em;
  display: grid;
  gap: 10px;
}
.steps li::marker {
  font-family: var(--font-mono);
  color: var(--mute);
}
.checks {
  list-style: none;
  padding: 0;
}
.checks li {
  display: flex;
  gap: 10px;
}
.checks li::before {
  content: '';
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 3px;
  border-radius: 5px;
  box-shadow: inset 0 0 0 1.5px var(--switch);
}
.challenge .ch {
  font-size: 1.2rem;
}
.challenge label {
  color: var(--mute);
  margin-top: 8px;
}
textarea {
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--paper);
  font: inherit;
  resize: vertical;
  transition: border-color 160ms;
}
textarea:focus {
  outline: none;
  border-color: var(--host);
}
.summary li::marker {
  color: var(--packet);
}
.done-btn {
  justify-self: start;
  margin-top: 12px;
}
.done-btn:disabled {
  --bg: var(--switch);
  cursor: default;
}
.pager {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}
.pg {
  display: grid;
  gap: 4px;
  max-width: 30ch;
  text-decoration: none;
}
.pg .mono {
  color: var(--mute);
}
.missing {
  padding-block: 200px;
  display: grid;
  gap: 24px;
  justify-items: start;
}
@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
  .toc {
    position: static;
  }
  .toc ol {
    display: none;
  }
}
</style>
