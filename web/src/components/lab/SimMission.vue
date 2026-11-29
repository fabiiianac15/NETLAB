<script setup lang="ts">
import { computed } from 'vue'
import type { Objective } from '../../sim/scenarios'

/** La misión en pasos cortos: solo el paso actual se despliega. */
const props = defineProps<{
  objectives: Objective[]
  done: string[]
  answers: Record<string, number>
  wrong: Record<string, number[]>
  progress: Record<string, string>
  hints: string[]
  hintsUsed: number
}>()
const emit = defineEmits<{ answer: [id: string, option: number]; hint: [] }>()

const currentIdx = computed(() => props.objectives.findIndex((o) => !props.done.includes(o.id)))
const pct = computed(() => (props.done.length / props.objectives.length) * 100)

function state(i: number) {
  const o = props.objectives[i]
  if (props.done.includes(o.id)) return 'done'
  return i === currentIdx.value ? 'now' : 'next'
}
/** La explicación de una predicción se muestra cuando el paso siguiente ya está hecho. */
function revealPrediction(i: number) {
  const next = props.objectives[i + 1]
  return !next || props.done.includes(next.id)
}
</script>

<template>
  <section class="mission" aria-label="Misión">
    <header class="top">
      <p class="mono tnum">{{ done.length }}/{{ objectives.length }} pasos</p>
      <div class="bar" aria-hidden="true"><span :style="{ width: pct + '%' }" /></div>
    </header>

    <ol class="steps">
      <li v-for="(o, i) in objectives" :key="o.id" :class="state(i)" :aria-current="state(i) === 'now' ? 'step' : undefined">
        <span class="mark" aria-hidden="true">
          <svg v-if="state(i) === 'done'" width="12" height="12" viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5 5.5-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
          <template v-else>{{ i + 1 }}</template>
        </span>
        <div class="txt">
          <p class="t">
            {{ o.title }}
            <span v-if="progress[o.id] && state(i) !== 'done'" class="mono tnum prog">{{ progress[o.id] }}</span>
          </p>

          <!-- Paso actual -->
          <template v-if="state(i) === 'now'">
            <p v-if="o.hint" class="hint">{{ o.hint }}</p>
            <div v-if="o.options" class="q">
              <p class="question">{{ o.question }}</p>
              <div class="opts">
                <button
                  v-for="(op, k) in o.options"
                  :key="k"
                  type="button"
                  class="opt"
                  :class="{ bad: wrong[o.id]?.includes(k) }"
                  :disabled="wrong[o.id]?.includes(k)"
                  @click="emit('answer', o.id, k)"
                >
                  {{ op }}
                </button>
              </div>
              <p v-if="wrong[o.id]?.length" class="nope" role="status">Esa opción no explica toda la evidencia. Mira otra vez la captura o la consola.</p>
            </div>
          </template>

          <!-- Paso completado -->
          <template v-else-if="state(i) === 'done' && o.options && answers[o.id] != null">
            <p v-if="o.kind === 'predict'" class="res">
              Predijiste: <strong>{{ o.options[answers[o.id]] }}</strong>
              <template v-if="revealPrediction(i) && o.answer != null">
                <span :class="answers[o.id] === o.answer ? 'yes' : 'no'">{{ answers[o.id] === o.answer ? ' · acertaste' : ' · no era así' }}</span>
              </template>
            </p>
            <p v-else class="res">{{ o.options[answers[o.id]] }}</p>
            <p v-if="o.explain && (o.kind !== 'predict' || revealPrediction(i))" class="explain">{{ o.explain }}</p>
          </template>
        </div>
      </li>
    </ol>

    <footer v-if="hints.length" class="hints">
      <TransitionGroup name="h" tag="ol">
        <li v-for="(h, k) in hints.slice(0, hintsUsed)" :key="k">{{ h }}</li>
      </TransitionGroup>
      <button v-if="hintsUsed < hints.length" type="button" class="btn btn--ghost hint-btn" @click="emit('hint')">
        ¿Atascado? Pista {{ hintsUsed + 1 }}/{{ hints.length }}
      </button>
    </footer>
  </section>
</template>

<style scoped>
.mission {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}
.top {
  display: grid;
  gap: 8px;
}
.top .mono {
  color: var(--mute);
}
.bar {
  height: 4px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--switch);
  transition: width 500ms var(--ease-out);
}
.steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;
}
.steps li {
  display: grid;
  grid-template-columns: 28px 1fr;
  gap: 12px;
  padding: 10px 10px 10px 8px;
  border-radius: 14px;
  transition: background-color 300ms var(--ease-out);
}
.steps li.now {
  background: var(--paper);
  box-shadow: 0 0 0 1px var(--line), 0 10px 24px -16px rgb(17 21 20 / 0.4);
}
.mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font: 600 0.75rem var(--font-mono);
  box-shadow: inset 0 0 0 1.5px var(--line);
  color: var(--mute);
  transition: background-color 300ms, color 300ms, transform 300ms var(--ease-out);
}
.now .mark {
  background: var(--ink);
  color: var(--paper);
  box-shadow: none;
}
.done .mark {
  background: var(--switch);
  color: #fff;
  box-shadow: none;
  animation: pop 400ms var(--ease-out);
}
@keyframes pop {
  0% { transform: scale(0.6); }
  60% { transform: scale(1.12); }
  100% { transform: scale(1); }
}
.txt {
  min-width: 0;
  padding-top: 4px;
}
.t {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.94rem;
  font-weight: 500;
  line-height: 1.3;
}
.next .t {
  color: var(--mute);
}
.done .t {
  color: var(--mute);
}
.prog {
  flex-shrink: 0;
  color: var(--switch);
  font-weight: 600;
}
.hint {
  margin-top: 6px;
  font-size: 0.86rem;
  color: var(--ink-3);
}
.q {
  margin-top: 10px;
  display: grid;
  gap: 8px;
}
.question {
  font-size: 0.9rem;
  font-weight: 500;
}
.opts {
  display: grid;
  gap: 6px;
}
.opt {
  min-height: 42px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--paper);
  font: 500 0.86rem var(--font-sans);
  text-align: left;
  color: var(--ink);
  cursor: pointer;
  transition-property: border-color, background-color, transform;
  transition-duration: 150ms;
}
.opt:active:not(:disabled) {
  transform: scale(0.98);
}
@media (hover: hover) and (pointer: fine) {
  .opt:hover:not(:disabled) {
    border-color: var(--ink);
  }
}
.opt.bad {
  border-color: var(--packet);
  background: rgb(229 72 44 / 0.06);
  text-decoration: line-through;
  opacity: 0.6;
}
.nope {
  font-size: 0.8rem;
  color: var(--packet);
}
.res {
  margin-top: 4px;
  font-size: 0.82rem;
  color: var(--mute);
}
.res .yes {
  color: var(--switch);
  font-weight: 600;
}
.res .no {
  color: var(--packet);
  font-weight: 600;
}
.explain {
  margin-top: 6px;
  padding: 8px 10px;
  border-left: 2px solid var(--router);
  font-size: 0.82rem;
  color: var(--ink-3);
  background: rgb(217 154 18 / 0.07);
  border-radius: 0 8px 8px 0;
}
.hints {
  display: grid;
  gap: 10px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.hints ol {
  margin: 0;
  padding-left: 1.2em;
  display: grid;
  gap: 6px;
  font-size: 0.86rem;
}
.hint-btn {
  justify-self: start;
  min-height: 38px;
  font-size: 0.84rem;
}
.h-enter-active {
  transition: opacity 260ms var(--ease-out), transform 260ms var(--ease-out);
}
.h-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
</style>
