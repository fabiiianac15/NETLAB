<script setup lang="ts">
import { computed, markRaw, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { gsap } from '../../lib/scroll'
import { reducedMotion } from '../../composables/useMotion'
import { useProgress } from '../../composables/useProgress'
import { useContent } from '../../composables/useContent'
import { Sim } from '../../sim/engine'
import { prompt as promptOf, runCommand, type CliState } from '../../sim/cli'
import type { LabCtx, Objective, Scenario } from '../../sim/scenarios'
import type { SimEvent } from '../../sim/types'
import type { Lab } from '../../content/types'
import SimCanvas from './SimCanvas.vue'
import SimTerminal, { type TermLine } from './SimTerminal.vue'
import SimCapture, { type CaptureRow } from './SimCapture.vue'
import SimInspector from './SimInspector.vue'
import SimMission from './SimMission.vue'
import InkLink from '../InkLink.vue'

const props = defineProps<{ lab: Lab; scenario: Scenario }>()
const emit = defineEmits<{ reset: [] }>()

const progress = useProgress()
const content = useContent()
const rec = progress.lab(props.lab.slug)

/* ---------------- estado de la simulación ---------------- */
const topo = reactive(props.scenario.topology)
// el motor no debe ser reactivo; el estado que lee (topo) sí lo es
const sim = markRaw(new Sim(topo))
const canvas = ref<InstanceType<typeof SimCanvas>>()

const selected = ref<string | null>(null)
const consoleDev = ref(props.scenario.start)
const cli = reactive<Record<string, CliState>>({})
const lines = reactive<Record<string, TermLine[]>>({})
const rows = ref<CaptureRow[]>([])
const filter = ref('')
const openRow = ref<number | null>(null)
const busy = ref(false)
const toast = ref('')
let lineId = 0
let frameNo = 0
let clock = 0
let tl: gsap.core.Timeline | null = null

const ctx = reactive({ sim, history: [], inspected: new Set(), opened: new Set(), filter: '' }) as LabCtx
watch(filter, (f) => (ctx.filter = f))

const devices = computed(() => [...topo.devices].sort((a, b) => a.x - b.x))
const current = computed(() => sim.dev(consoleDev.value))
const prompt = computed(() => promptOf(current.value, cli[consoleDev.value] ?? { mode: 'exec' }))
const chips = computed(() => props.scenario.commands[consoleDev.value] ?? [])
const inspected = computed(() => (selected.value ? sim.dev(selected.value) : null))

/* ---------------- misión ---------------- */
const objectives = computed<Objective[]>(() =>
  props.scenario.objectives.map((o) => {
    if (!o.fromLab || !props.lab.hypotheses?.length) return o
    const hs = props.lab.hypotheses
    return { ...o, options: hs.map((h) => h.label), answer: hs.findIndex((h) => h.id === props.lab.correctHypothesis), explain: props.lab.rootCause }
  }),
)
const answers = reactive<Record<string, number>>({})
const wrong = reactive<Record<string, number[]>>({})

/** Los pasos se completan en orden: uno no cuenta hasta que el anterior está hecho. */
const done = computed(() => {
  const out: string[] = []
  for (const o of objectives.value) {
    const ok = o.options ? answers[o.id] != null : Boolean(o.check?.(ctx))
    if (!ok) break
    out.push(o.id)
  }
  return out
})
const progressText = computed(() => Object.fromEntries(objectives.value.filter((o) => o.progress).map((o) => [o.id, o.progress!(ctx)])))
const solved = computed(() => done.value.length === objectives.value.length)
const showWin = ref(false)
watch(solved, (v) => {
  if (!v) return
  rec.solved = true
  setTimeout(() => (showWin.value = true), 700)
})

function answer(id: string, k: number) {
  const o = objectives.value.find((x) => x.id === id)!
  if (o.kind === 'predict' || k === o.answer) {
    answers[id] = k
    if (o.fromLab) rec.hypothesis = props.lab.hypotheses?.[k]?.id
  } else (wrong[id] ??= []).push(k)
}

/* ---------------- consola y reproducción ---------------- */
function push(dev: string, text: string, kind: TermLine['kind'] = 'out') {
  ;(lines[dev] ??= []).push({ id: ++lineId, text, kind })
}

function run(cmd: string) {
  if (busy.value) return
  const dev = consoleDev.value
  const state = (cli[dev] ??= { mode: 'exec' })
  push(dev, `${promptOf(sim.dev(dev), state)} ${cmd}`, 'cmd')
  sim.begin()
  const result = runCommand(sim, dev, cmd, state)
  const entry = { dev, cmd: cmd.trim().toLowerCase().replace(/\s+/g, ' '), result }
  play([...sim.events], () => ctx.history.push(entry))
}

const SLOW = 0.55
const FAST = 0.17

function play(events: SimEvent[], done: () => void) {
  busy.value = true
  const end = events.reduce((m, e) => Math.max(m, e.t + (e.kind === 'hop' ? 1 : 0)), 0)
  const start: number[] = [0]
  for (let t = 0; t < end; t++) {
    const hops = events.filter((e) => e.kind === 'hop' && e.t === t) as Extract<SimEvent, { kind: 'hop' }>[]
    const d = hops.length ? (hops.every((h) => h.fast) ? FAST : SLOW) : 0.08
    start[t + 1] = start[t] + d
  }
  const at = (t: number) => start[Math.min(t, end)]
  const dur = (t: number) => at(t + 1) - at(t)
  const animate = !reducedMotion.value

  tl = gsap.timeline({
    paused: true,
    onComplete: () => {
      clock += at(end) + 0.25
      busy.value = false
      tl = null
      done()
    },
  })
  for (const e of events) {
    const p = at(e.t)
    if (e.kind === 'hop') {
      if (animate && canvas.value) tl.add(canvas.value.hop(e.from, e.to, e.frame, dur(e.t)), p)
    } else if (e.kind === 'capture') {
      const c = clock
      tl.call(() => rows.value.push({ no: ++frameNo, time: c + p, frame: e.frame }), [], p)
    } else if (e.kind === 'print') tl.call(() => push(e.device, e.text), [], p)
    else if (e.kind === 'drop') tl.call(() => canvas.value?.drop(e.device, e.reason), [], p)
    else if (e.kind === 'apply') tl.call(e.fn, [], p)
    else if (e.kind === 'learn') {
      const text = e.table === 'arp' ? `ARP + ${e.key}` : `MAC …${e.key.slice(-5)} → ${e.value.split(' ')[0]}`
      tl.call(() => animate && canvas.value?.learn(e.device, text), [], p)
    }
  }
  tl.to({}, { duration: 0.01 }, at(end))
  tl.play()
  if (!animate) tl.progress(1)
}

function skip() {
  tl?.progress(1)
}

function select(id: string) {
  selected.value = selected.value === id ? null : id
  consoleDev.value = id
  ctx.inspected.add(id)
}
function pickConsole(id: string) {
  consoleDev.value = id
}
function open(row: CaptureRow) {
  openRow.value = row.no
  ctx.opened.add(`${row.frame.proto}:${row.frame.kind}`)
}
function changed(msg: string) {
  toast.value = msg
  setTimeout(() => toast.value === msg && (toast.value = ''), 2600)
}
function hint() {
  if (rec.hintsUsed < props.lab.hints.length) rec.hintsUsed++
}

const who = (mac: string) => sim.label(mac)
const owner = (mac: string) => topo.devices.find((d) => d.ifaces.some((i) => i.mac === mac))?.id ?? null
const lanes = computed(() => devices.value.map((d) => ({ id: d.id, label: d.label })))

const nextLab = computed(() => {
  const labs = content.value.labs
  const i = labs.findIndex((l) => l.slug === props.lab.slug)
  return labs[i + 1] ?? null
})
const predictions = computed(() => {
  const ps = objectives.value.filter((o) => o.kind === 'predict' && answers[o.id] != null)
  return { hit: ps.filter((o) => answers[o.id] === o.answer).length, total: ps.length }
})

onBeforeUnmount(() => tl?.kill())
</script>

<template>
  <div class="ws">
    <header class="bar">
      <RouterLink to="/laboratorios" class="back" aria-label="Volver a laboratorios">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </RouterLink>
      <div class="ttl">
        <p class="mono">{{ lab.code }}</p>
        <h1>{{ lab.title }}</h1>
      </div>
      <p class="goal">{{ scenario.mission }}</p>
      <button type="button" class="btn btn--ghost reset" @click="emit('reset')">Reiniciar</button>
    </header>

    <aside class="side">
      <SimMission
        :objectives="objectives"
        :done="done"
        :answers="answers"
        :wrong="wrong"
        :progress="progressText"
        :hints="lab.hints.map((h) => h.text)"
        :hints-used="rec.hintsUsed"
        @answer="answer"
        @hint="hint"
      />
    </aside>

    <section class="stage" aria-label="Laboratorio">
      <div class="canvas-wrap">
        <SimCanvas ref="canvas" :topo="topo" :selected="selected" @select="select" />
        <p class="legend mono" aria-hidden="true">
          <span><i style="background: #d99a12" />ARP</span>
          <span><i style="background: #e5482c" />ICMP</span>
          <span><i style="background: #17876b" />DHCP</span>
          <span><i style="background: #2e5bd6" />TCP</span>
          <span><i style="background: #111514" />HTTP</span>
        </p>
        <p v-if="!selected" class="tip mono" aria-hidden="true">Clic en un equipo para abrirlo</p>
        <Transition name="insp">
          <SimInspector v-if="inspected" :key="inspected.id" class="inspector" :device="inspected" :topo="topo" @close="selected = null" @changed="changed" />
        </Transition>
        <Transition name="toast">
          <p v-if="toast" class="toast" role="status">{{ toast }}</p>
        </Transition>

        <Transition name="win">
          <div v-if="showWin" class="win" role="dialog" aria-labelledby="win-t">
            <div class="confetti" aria-hidden="true"><i v-for="n in 18" :key="n" :style="{ '--n': n }" /></div>
            <p class="eyebrow">Laboratorio resuelto</p>
            <h2 id="win-t">Bien diagnosticado.</h2>
            <dl class="stats tnum">
              <div><dt>Comandos</dt><dd>{{ ctx.history.length }}</dd></div>
              <div><dt>Paquetes</dt><dd>{{ rows.length }}</dd></div>
              <div><dt>Pistas</dt><dd>{{ rec.hintsUsed }}</dd></div>
              <div v-if="predictions.total"><dt>Predicciones</dt><dd>{{ predictions.hit }}/{{ predictions.total }}</dd></div>
            </dl>
            <p v-if="lab.rootCause" class="cause">{{ lab.rootCause }}</p>
            <div class="win-actions">
              <InkLink v-if="nextLab" :to="`/laboratorio/${nextLab.slug}`">Siguiente: {{ nextLab.title }}</InkLink>
              <InkLink v-else to="/laboratorios">Ver todos los laboratorios</InkLink>
              <button type="button" class="btn btn--ghost" @click="showWin = false">Seguir explorando</button>
            </div>
          </div>
        </Transition>
      </div>

      <div class="panes">
        <SimTerminal
          :devices="devices"
          :current="consoleDev"
          :lines="lines[consoleDev] ?? []"
          :prompt="prompt"
          :chips="chips"
          :busy="busy"
          @run="run"
          @select="pickConsole"
          @skip="skip"
        />
        <SimCapture
          v-model:filter="filter"
          :rows="rows"
          :selected="openRow"
          :who="who"
          :lanes="lanes"
          :owner="owner"
          @open="open"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.ws {
  display: grid;
  grid-template-columns: 330px minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  gap: 14px;
  height: 100svh;
  min-height: 760px;
  padding: 80px 16px 16px;
}
.bar {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 4px 4px 0;
}
.back {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  box-shadow: inset 0 0 0 1px var(--line);
  flex-shrink: 0;
}
.ttl .mono {
  color: var(--mute);
}
h1 {
  font-size: clamp(1.3rem, 2vw, 1.7rem);
  letter-spacing: -0.02em;
}
.goal {
  flex: 1;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--line);
  color: var(--ink-3);
  font-size: 0.95rem;
}
.reset {
  min-height: 40px;
  font-size: 0.86rem;
}
.side {
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
  border-radius: var(--r-lg);
  background: var(--paper-2);
}
.stage {
  display: grid;
  grid-template-rows: minmax(300px, 1fr) minmax(330px, 40vh);
  gap: 14px;
  min-width: 0;
  min-height: 0;
}
.canvas-wrap {
  position: relative;
  min-height: 0;
  padding: 8px 12px 28px;
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: 0 0 0 1px var(--line);
  overflow: hidden;
}
.legend {
  position: absolute;
  left: 16px;
  bottom: 12px;
  display: flex;
  gap: 12px;
  margin: 0;
  color: var(--mute);
}
.legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.legend i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
.tip {
  position: absolute;
  top: 14px;
  left: 16px;
  margin: 0;
  color: var(--mute);
}
.inspector {
  position: absolute;
  top: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 3;
}
.insp-enter-active,
.insp-leave-active {
  transition: opacity 220ms var(--ease-out), transform 220ms var(--ease-out);
}
.insp-enter-from,
.insp-leave-to {
  opacity: 0;
  transform: translateX(16px);
}
.toast {
  position: absolute;
  left: 50%;
  bottom: 14px;
  z-index: 4;
  translate: -50% 0;
  margin: 0;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--switch);
  color: #fff;
  font: 500 0.8rem var(--font-mono);
  white-space: nowrap;
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 200ms, transform 200ms var(--ease-out);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
.panes {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 14px;
  min-height: 0;
}

/* ---------- resuelto ---------- */
.win {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 14px;
  padding: clamp(24px, 5vw, 64px);
  background: rgb(17 21 20 / 0.94);
  color: var(--paper);
  overflow: hidden;
}
.win .eyebrow {
  color: var(--switch);
}
.win h2 {
  font-size: clamp(2.2rem, 4.4vw, 3.8rem);
}
.stats {
  display: flex;
  gap: 32px;
  margin: 6px 0;
}
.stats dt {
  font: 500 0.7rem var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--mute-on-ink);
}
.stats dd {
  margin: 0;
  font-size: 2rem;
  font-weight: 500;
}
.cause {
  max-width: 62ch;
  color: var(--mute-on-ink);
}
.win-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
}
.win-actions .btn--ghost {
  --fg: var(--paper);
  min-height: 52px;
  border-color: var(--line-on-ink);
}
.win-enter-active {
  transition: opacity 400ms var(--ease-out), clip-path 600ms var(--ease-out);
}
.win-enter-from {
  opacity: 0;
  clip-path: circle(0% at 50% 50%);
}
.win-enter-to {
  clip-path: circle(150% at 50% 50%);
}
.win-leave-active {
  transition: opacity 200ms;
}
.win-leave-to {
  opacity: 0;
}
.confetti i {
  position: absolute;
  top: -20px;
  left: calc(var(--n) * 5.4%);
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: var(--packet);
  animation: fall 2.4s var(--ease-out) forwards;
  animation-delay: calc(var(--n) * 40ms);
}
.confetti i:nth-child(4n + 1) { background: var(--switch); }
.confetti i:nth-child(4n + 2) { background: var(--router); }
.confetti i:nth-child(4n + 3) { background: var(--host); }
@keyframes fall {
  to {
    transform: translateY(110vh) rotate(540deg);
    opacity: 0;
  }
}

@media (max-width: 1100px) {
  .ws {
    grid-template-columns: 1fr;
    grid-template-rows: none;
    height: auto;
  }
  /* en móvil: topología → misión → consola → captura */
  .stage {
    display: contents;
  }
  /* la topología queda fija arriba para ver los paquetes mientras se usa la consola */
  .canvas-wrap {
    order: 1;
    position: sticky;
    top: 66px;
    z-index: 4;
    height: 38svh;
    min-height: 240px;
    box-shadow: 0 0 0 1px var(--line), 0 14px 30px -18px rgb(17 21 20 / 0.45);
  }
  .legend span:nth-child(n + 4),
  .tip {
    display: none;
  }
  .side {
    order: 2;
    max-height: none;
  }
  .panes {
    order: 3;
  }
  .canvas-wrap {
    padding: 34px 8px 40px;
  }
  .panes {
    grid-template-columns: 1fr;
  }
  .panes > * {
    height: 420px;
  }
  .goal {
    display: none;
  }
  .inspector {
    top: auto;
    left: 8px;
    right: 8px;
    bottom: 8px;
    width: auto;
    max-height: 70%;
  }
}
</style>
