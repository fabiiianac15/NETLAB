<script setup lang="ts">
import { ref } from 'vue'
import type { QuizQuestion } from '../content/types'

const props = defineProps<{ q: QuizQuestion; index: number }>()
const emit = defineEmits<{ answered: [correct: boolean] }>()
const picked = ref<number | null>(null)

function pick(i: number) {
  if (picked.value !== null) return
  picked.value = i
  emit('answered', i === props.q.answer)
}
</script>

<template>
  <fieldset class="quiz">
    <legend><span class="mono">Pregunta {{ index + 1 }}</span>{{ q.prompt }}</legend>
    <button
      v-for="(o, i) in q.options"
      :key="i"
      type="button"
      class="opt"
      :class="{ right: picked !== null && i === q.answer, wrong: picked === i && i !== q.answer }"
      :aria-pressed="picked === i"
      :disabled="picked !== null && picked !== i && i !== q.answer"
      @click="pick(i)"
    >
      <span class="key mono">{{ String.fromCharCode(65 + i) }}</span>{{ o }}
    </button>
    <Transition name="fb">
      <p v-if="picked !== null" class="fb" :class="picked === q.answer ? 'ok' : 'ko'" role="status">
        <strong>{{ picked === q.answer ? 'Correcto.' : 'No exactamente.' }}</strong> {{ q.explanation }}
      </p>
    </Transition>
  </fieldset>
</template>

<style scoped>
.quiz {
  margin: 0;
  padding: 0;
  border: 0;
  display: grid;
  gap: 8px;
}
legend {
  display: grid;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 1.15rem;
  font-weight: 500;
  text-wrap: pretty;
}
legend .mono {
  color: var(--mute);
}
.opt {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 52px;
  padding: 10px 16px 10px 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--paper);
  font: inherit;
  font-size: 0.98rem;
  text-align: left;
  color: var(--ink);
  cursor: pointer;
  transition-property: border-color, background-color, transform, opacity;
  transition-duration: 160ms;
  transition-timing-function: var(--ease-out);
}
.opt:active:not(:disabled) {
  transform: scale(0.985);
}
@media (hover: hover) and (pointer: fine) {
  .opt:hover:not(:disabled) {
    border-color: var(--ink);
  }
}
.opt:disabled {
  opacity: 0.45;
  cursor: default;
}
.key {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--paper-2);
  flex-shrink: 0;
}
.opt.right {
  border-color: var(--switch);
  background: rgb(23 135 107 / 0.08);
}
.opt.right .key {
  background: var(--switch);
  color: var(--paper);
}
.opt.wrong {
  border-color: var(--packet);
  background: rgb(229 72 44 / 0.07);
}
.opt.wrong .key {
  background: var(--packet);
  color: var(--paper);
}
.fb {
  margin-top: 8px;
  padding: 14px 16px;
  border-radius: 12px;
  font-size: 0.95rem;
}
.fb.ok {
  background: rgb(23 135 107 / 0.1);
}
.fb.ko {
  background: rgb(229 72 44 / 0.08);
}
.fb-enter-active {
  transition: opacity 260ms var(--ease-out), transform 260ms var(--ease-out);
}
.fb-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
</style>
