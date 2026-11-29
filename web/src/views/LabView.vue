<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CodeBlock from '../components/CodeBlock.vue'
import InkLink from '../components/InkLink.vue'
import { useContent } from '../composables/useContent'
import { useProgress } from '../composables/useProgress'

const props = defineProps<{ slug: string }>()
const content = useContent()
const progress = useProgress()

const lab = computed(() => content.value.labs.find((l) => l.slug === props.slug))
const rec = computed(() => (lab.value ? progress.lab(lab.value.slug) : null))
const isDiag = computed(() => Boolean(lab.value?.hypotheses?.length))

const choice = ref<string | undefined>(rec.value?.hypothesis)
const evidence = ref('')
const verified = ref<boolean[]>([])
const committed = computed(() => Boolean(rec.value?.hypothesis))
const right = computed(() => rec.value?.hypothesis === lab.value?.correctHypothesis)

watch(lab, (l) => {
  if (l) {
    document.title = `${l.code} · ${l.title} · NETLAB`
    verified.value = l.verify.map(() => false)
  }
}, { immediate: true })

const allVerified = computed(() => verified.value.length > 0 && verified.value.every(Boolean))
watch(allVerified, (v) => {
  if (v && rec.value) rec.value.solved = true
})

function revealHint() {
  if (rec.value && lab.value && rec.value.hintsUsed < lab.value.hints.length) rec.value.hintsUsed++
}
function commit() {
  if (rec.value && choice.value) rec.value.hypothesis = choice.value
}
function retry() {
  if (rec.value) rec.value.hypothesis = undefined
  choice.value = undefined
}

const toolLabel = { 'packet-tracer': 'Packet Tracer', wireshark: 'Wireshark', terminal: 'Terminal' } as const
</script>

<template>
  <div v-if="lab && rec" class="lab wrap">
    <header class="top">
      <nav class="crumbs mono" aria-label="Migas de pan"><RouterLink to="/laboratorios">Laboratorios</RouterLink> / {{ lab.code }}</nav>
      <h1>{{ lab.title }}</h1>
      <div class="meta">
        <span class="chip" :style="{ '--dot': lab.tool === 'wireshark' ? 'var(--host)' : 'var(--switch)' }">{{ toolLabel[lab.tool] }}</span>
        <span class="chip">{{ lab.kind }}</span>
        <span v-if="rec.solved" class="chip" style="--dot: var(--switch)">Verificado</span>
      </div>
      <p class="obj">{{ lab.objective }}</p>
    </header>

    <div class="cols">
      <div class="main">
        <section v-if="lab.symptom" class="card symptom">
          <p class="eyebrow">01 · Síntoma</p>
          <p class="big">{{ lab.symptom }}</p>
        </section>

        <section class="card">
          <p class="eyebrow">Topología</p>
          <pre class="topo">{{ lab.topology }}</pre>
        </section>

        <section class="card">
          <p class="eyebrow">{{ isDiag ? '02 · Reúne evidencias antes de cambiar nada' : 'Pasos' }}</p>
          <CodeBlock :lines="lab.steps" :title="isDiag ? 'Pruebas sugeridas' : 'Configuración y prueba'" />
          <ul class="qs">
            <li v-for="(q, i) in lab.questions" :key="i">{{ q }}</li>
          </ul>
        </section>

        <section v-if="isDiag" class="card">
          <p class="eyebrow">03 · Hipótesis</p>
          <fieldset class="hyp" :disabled="committed">
            <legend class="sr-only">Elige la causa más probable</legend>
            <label v-for="h in lab.hypotheses" :key="h.id" class="h" :class="{ sel: choice === h.id }">
              <input v-model="choice" type="radio" name="hyp" :value="h.id" />
              <span>{{ h.label }}</span>
            </label>
          </fieldset>
          <label class="mono lbl" for="evidence">Evidencia que la respalda</label>
          <textarea id="evidence" v-model="evidence" rows="2" :disabled="committed" placeholder="Ej.: el ping al gateway responde, así que…" />
          <button v-if="!committed" type="button" class="btn" :disabled="!choice" @click="commit">Registrar hipótesis</button>

          <Transition name="reveal">
            <div v-if="committed" class="result" :class="right ? 'ok' : 'ko'" role="status">
              <template v-if="right">
                <p class="eyebrow">04 · Causa raíz</p>
                <p>{{ lab.rootCause }}</p>
                <CodeBlock v-if="lab.fix?.length" :lines="lab.fix" title="Corrección mínima" />
              </template>
              <template v-else>
                <p><strong>Esa hipótesis no explica toda la evidencia.</strong> Revisa la siguiente pista y vuelve a intentarlo.</p>
                <button type="button" class="btn btn--ghost" @click="retry">Cambiar hipótesis</button>
              </template>
            </div>
          </Transition>
        </section>

        <section class="card">
          <p class="eyebrow">{{ isDiag ? '05 · Verificación' : 'Comprobación' }}</p>
          <label v-for="(v, i) in lab.verify" :key="i" class="vrow" :class="{ on: verified[i] }">
            <input v-model="verified[i]" type="checkbox" :disabled="isDiag && !right" />
            <span>{{ v }}</span>
          </label>
          <p v-if="isDiag && !right" class="mono note">Disponible cuando identifiques la causa raíz.</p>
        </section>
      </div>

      <aside class="side">
        <div class="hints card">
          <div class="hh">
            <p class="eyebrow">Pistas</p>
            <span class="mono tnum">{{ rec.hintsUsed }}/{{ lab.hints.length }}</span>
          </div>
          <TransitionGroup name="hint" tag="ol">
            <li v-for="(h, i) in lab.hints.slice(0, rec.hintsUsed)" :key="i">{{ h.text }}</li>
          </TransitionGroup>
          <button v-if="rec.hintsUsed < lab.hints.length" type="button" class="btn btn--ghost" @click="revealHint">
            Ver pista {{ rec.hintsUsed + 1 }}
          </button>
          <p class="mono note">Se registra cuántas pistas usas, pero no penaliza de forma excesiva.</p>
        </div>
        <InkLink to="/laboratorios">Otros laboratorios</InkLink>
      </aside>
    </div>
  </div>
  <div v-else class="wrap missing">
    <h1>Laboratorio no encontrado</h1>
    <RouterLink to="/laboratorios" class="btn">Volver</RouterLink>
  </div>
</template>

<style scoped>
.lab {
  padding-block: 130px 100px;
}
.crumbs {
  color: var(--mute);
}
h1 {
  font-size: clamp(2.4rem, 5.4vw, 4.6rem);
  margin-block: 18px 20px;
  max-width: 20ch;
}
.meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.obj {
  margin-top: 22px;
  max-width: 60ch;
  font-size: 1.15rem;
  color: var(--ink-3);
}
.cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 32px;
  margin-top: 56px;
  align-items: start;
}
.main {
  display: grid;
  gap: 16px;
}
.card {
  display: grid;
  gap: 14px;
  padding: clamp(20px, 3vw, 30px);
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: 0 0 0 1px var(--line);
}
.symptom {
  background: var(--ink);
  color: var(--paper);
  box-shadow: none;
}
.symptom .eyebrow {
  color: var(--packet);
}
.big {
  font-size: clamp(1.3rem, 2.2vw, 1.7rem);
  line-height: 1.25;
  letter-spacing: -0.015em;
}
.topo {
  margin: 0;
  padding: 16px;
  border-radius: 10px;
  background: var(--paper-2);
  font-size: 0.86rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.qs {
  margin: 0;
  padding-left: 1.2em;
  display: grid;
  gap: 6px;
  color: var(--ink-3);
}
.hyp {
  border: 0;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.h {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 52px;
  padding: 0 16px;
  border-radius: 12px;
  box-shadow: inset 0 0 0 1px var(--line);
  cursor: pointer;
  transition: box-shadow 160ms;
}
.h.sel {
  box-shadow: inset 0 0 0 2px var(--ink);
}
.hyp:disabled .h {
  cursor: default;
  opacity: 0.7;
}
.hyp:disabled .h.sel {
  opacity: 1;
}
input[type='radio'],
input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--ink);
  flex-shrink: 0;
}
.lbl {
  color: var(--mute);
}
textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--paper);
  font: inherit;
  resize: vertical;
}
.card > .btn {
  justify-self: start;
}
.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.result {
  display: grid;
  gap: 12px;
  padding: 18px;
  border-radius: 14px;
}
.result.ok {
  background: rgb(23 135 107 / 0.1);
}
.result.ko {
  background: rgb(229 72 44 / 0.08);
}
.result .btn {
  justify-self: start;
}
.vrow {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 44px;
  cursor: pointer;
  transition: color 160ms;
}
.vrow.on span {
  text-decoration: line-through;
  text-decoration-color: var(--switch);
  color: var(--mute);
}
.note {
  color: var(--mute);
}
.side {
  position: sticky;
  top: 90px;
  display: grid;
  gap: 16px;
  justify-items: start;
}
.hints {
  width: 100%;
}
.hh {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.hints ol {
  margin: 0;
  padding-left: 1.2em;
  display: grid;
  gap: 10px;
}
.hints .btn {
  justify-self: start;
}
.hint-enter-active,
.reveal-enter-active {
  transition: opacity 300ms var(--ease-out), transform 300ms var(--ease-out), filter 300ms var(--ease-out);
}
.hint-enter-from,
.reveal-enter-from {
  opacity: 0;
  transform: translateY(8px);
  filter: blur(4px);
}
.missing {
  padding-block: 200px;
  display: grid;
  gap: 24px;
  justify-items: start;
}
@media (max-width: 960px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .side {
    position: static;
    order: -1;
  }
}
</style>
