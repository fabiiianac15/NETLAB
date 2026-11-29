<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Draggable, gsap } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'
import { useContent } from '../composables/useContent'
import type { Term } from '../content/types'

const content = useContent()
const query = ref('')
const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  return content.value.glossary.filter((t) => !q || `${t.term} ${t.definition} ${t.tag}`.toLowerCase().includes(q))
})

/* ---------- Flashcards arrastrables ---------- */
const deck = ref<Term[]>([])
const flipped = ref(false)
const known = ref(0)
const review = ref(0)
const top = ref<HTMLElement>()
let drag: Draggable | null = null

function shuffle() {
  deck.value = [...content.value.glossary].sort(() => Math.random() - 0.5)
  known.value = 0
  review.value = 0
  flipped.value = false
}

function dismiss(dir: 1 | -1) {
  const el = top.value
  if (!el) return
  dir === 1 ? known.value++ : review.value++
  const finish = () => {
    const [card] = deck.value.splice(0, 1)
    if (dir === -1) deck.value.push(card) // las que hay que repasar vuelven al final
    flipped.value = false
    nextTick(bind)
  }
  if (reducedMotion.value) return finish()
  gsap.to(el, { x: dir * 640, rotation: dir * 24, autoAlpha: 0, duration: 0.35, ease: 'power2.in', onComplete: finish })
}

function bind() {
  drag?.kill()
  const el = top.value
  if (!el) return
  gsap.set(el, { x: 0, y: 0, rotation: 0, autoAlpha: 1 })
  if (reducedMotion.value) return
  ;[drag] = Draggable.create(el, {
    type: 'x,y',
    minimumMovement: 6,
    onDrag(this: Draggable) {
      gsap.set(el, { rotation: this.x / 18 })
      el.dataset.lean = this.x > 60 ? 'right' : this.x < -60 ? 'left' : ''
    },
    onRelease(this: Draggable) {
      el.dataset.lean = ''
      if (Math.abs(this.x) > 140) dismiss(this.x > 0 ? 1 : -1)
      else gsap.to(el, { x: 0, y: 0, rotation: 0, duration: 0.5, ease: 'elastic.out(1, 0.7)' })
    },
    onClick() {
      flipped.value = !flipped.value
    },
  })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') dismiss(1)
  else if (e.key === 'ArrowLeft') dismiss(-1)
  else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    flipped.value = !flipped.value
  }
}

onMounted(() => {
  shuffle()
  nextTick(bind)
})
// Cuando llega el contenido de Prismic se conserva el orden y lo que el usuario ya hizo;
// solo se baraja de nuevo si el conjunto de términos cambió.
watch(() => content.value.glossary, (terms) => {
  const byName = new Map(terms.map((t) => [t.term, t]))
  const same = deck.value.length === terms.length && deck.value.every((t) => byName.has(t.term))
  if (same) deck.value = deck.value.map((t) => byName.get(t.term)!)
  else {
    shuffle()
    nextTick(bind)
  }
})
onBeforeUnmount(() => drag?.kill())
</script>

<template>
  <div class="gl wrap">
    <header class="head">
      <p class="eyebrow">Repasar</p>
      <h1>Glosario.</h1>
    </header>

    <section class="cards-sec" aria-labelledby="fc-title">
      <div class="fc-copy">
        <h2 id="fc-title">Flashcards</h2>
        <p>Toca para girar. Arrastra a la derecha si la sabes, a la izquierda para repasarla más tarde. Con teclado: ← → y espacio.</p>
        <dl class="score tnum">
          <div><dt class="mono">Sabidas</dt><dd>{{ known }}</dd></div>
          <div><dt class="mono">Repasar</dt><dd>{{ review }}</dd></div>
          <div><dt class="mono">Quedan</dt><dd>{{ deck.length }}</dd></div>
        </dl>
        <div class="fc-actions">
          <button type="button" class="btn btn--ghost" @click="dismiss(-1)">← Repasar</button>
          <button type="button" class="btn" @click="dismiss(1)">La sé →</button>
          <button type="button" class="btn btn--ghost" @click="shuffle(); $nextTick(bind)">Barajar</button>
        </div>
      </div>

      <div class="stack" aria-live="polite">
        <div
          v-for="(t, i) in deck.slice(0, 3)"
          :key="t.term"
          :ref="(el) => { if (i === 0) top = el as HTMLElement }"
          class="fc"
          :class="{ front: i === 0, flipped: i === 0 && flipped }"
          :style="{ '--i': i }"
          :tabindex="i === 0 ? 0 : -1"
          :aria-hidden="i !== 0"
          :aria-label="i === 0 ? (flipped ? `${t.term}: ${t.definition}` : `${t.term}. Pulsa espacio para ver la definición`) : undefined"
          role="button"
          @keydown="i === 0 && onKey($event)"
        >
          <div class="inner">
            <div class="face a">
              <span class="chip">{{ t.tag }}</span>
              <p class="term">{{ t.term }}</p>
              <span class="mono tap">toca para girar</span>
            </div>
            <div class="face b">
              <span class="mono">{{ t.term }}</span>
              <p class="def">{{ t.definition }}</p>
            </div>
          </div>
          <span class="stamp yes mono" aria-hidden="true">la sé</span>
          <span class="stamp no mono" aria-hidden="true">repasar</span>
        </div>
        <p v-if="!deck.length" class="empty">Sin tarjetas.</p>
      </div>
    </section>

    <section class="search-sec" aria-labelledby="s-title">
      <h2 id="s-title">Buscar un término</h2>
      <label class="search">
        <span class="sr-only">Buscar</span>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M12.2 12.2L16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
        <input v-model="query" type="search" placeholder="ARP, gateway, VLAN…" />
      </label>
      <p class="mono count tnum" role="status">{{ results.length }} resultados</p>
      <dl class="terms">
        <div v-for="t in results" :key="t.term" class="t">
          <dt>{{ t.term }} <span class="mono tag">{{ t.tag }}</span></dt>
          <dd>{{ t.definition }}</dd>
        </div>
      </dl>
    </section>

    <section class="filters-sec" aria-labelledby="f-title">
      <h2 id="f-title">Filtros de Wireshark</h2>
      <p class="aside">Son filtros de visualización: ocultan o muestran paquetes ya capturados. Los filtros de captura se escriben en otra sintaxis y actúan antes de capturar.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Filtro</th><th>Qué muestra</th><th>Uso didáctico</th></tr></thead>
          <tbody>
            <tr v-for="f in content.filters" :key="f.expr">
              <td><code>{{ f.expr }}</code></td>
              <td>{{ f.shows }}</td>
              <td>{{ f.use }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.gl {
  padding-block: 140px 120px;
}
h1 {
  font-size: clamp(3.4rem, 9vw, 8rem);
  letter-spacing: -0.05em;
  margin-top: 16px;
}
h2 {
  font-size: clamp(1.8rem, 3vw, 2.6rem);
}
.cards-sec {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: 48px;
  align-items: center;
  margin-top: 64px;
}
.fc-copy p {
  margin-top: 14px;
  color: var(--mute);
  max-width: 42ch;
}
.score {
  display: flex;
  gap: 36px;
  margin: 28px 0;
}
.score dt {
  color: var(--mute);
}
.score dd {
  margin: 0;
  font-size: 2.4rem;
  font-weight: 500;
  letter-spacing: -0.03em;
}
.fc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.stack {
  position: relative;
  height: 400px;
  display: grid;
  place-items: center;
  perspective: 1400px;
}
.fc {
  position: absolute;
  width: min(380px, 86vw);
  height: 300px;
  transform: translateY(calc(var(--i) * 14px)) scale(calc(1 - var(--i) * 0.05));
  z-index: calc(10 - var(--i));
  transition: transform 400ms var(--ease-out);
  touch-action: none;
}
.fc:not(.front) {
  pointer-events: none;
}
.fc.front {
  cursor: grab;
}
.inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 560ms var(--ease-out);
}
.fc.flipped .inner {
  transform: rotateY(180deg);
}
.face {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 26px;
  border-radius: var(--r-lg);
  backface-visibility: hidden;
  box-shadow: var(--shadow-card);
}
.face .chip {
  align-self: flex-start;
}
.a {
  background: var(--paper);
  border: 1px solid var(--line);
}
.b {
  background: var(--ink);
  color: var(--paper);
  transform: rotateY(180deg);
}
.b .mono {
  color: var(--mute-on-ink);
}
.term {
  font-size: clamp(2rem, 4vw, 2.8rem);
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1;
}
.tap {
  color: var(--mute);
}
.def {
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 1.6rem;
  line-height: 1.2;
}
.stamp {
  position: absolute;
  top: 22px;
  padding: 6px 10px;
  border: 2px solid;
  border-radius: 8px;
  font-weight: 700;
  text-transform: uppercase;
  opacity: 0;
  transition: opacity 150ms;
  pointer-events: none;
}
.yes {
  right: 22px;
  color: var(--switch);
  rotate: 8deg;
}
.no {
  left: 22px;
  color: var(--packet);
  rotate: -8deg;
}
.fc[data-lean='right'] .yes,
.fc[data-lean='left'] .no {
  opacity: 1;
}
.search-sec,
.filters-sec {
  margin-top: 120px;
}
.search {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 560px;
  margin-top: 20px;
  padding: 0 18px;
  min-height: 56px;
  border-radius: 999px;
  box-shadow: inset 0 0 0 1px var(--line);
  color: var(--mute);
  transition: box-shadow 160ms;
}
.search:focus-within {
  box-shadow: inset 0 0 0 2px var(--ink);
}
.search input {
  flex: 1;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 1.05rem;
  color: var(--ink);
  outline: none;
}
.count {
  margin-top: 12px;
  color: var(--mute);
}
.terms {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 0 32px;
  margin-top: 24px;
}
.t {
  padding-block: 18px;
  border-top: 1px solid var(--line);
}
.t dt {
  font-weight: 600;
  font-size: 1.1rem;
}
.tag {
  margin-left: 6px;
  color: var(--mute);
  font-weight: 400;
}
.t dd {
  margin: 6px 0 0;
  color: var(--ink-3);
}
.aside {
  margin-top: 12px;
  max-width: 60ch;
  color: var(--mute);
}
.table-wrap {
  margin-top: 24px;
  overflow-x: auto;
  border-radius: var(--r-md);
  box-shadow: 0 0 0 1px var(--line);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.95rem;
}
th,
td {
  text-align: left;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
}
th {
  font: 500 0.72rem var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--mute);
  background: var(--paper-2);
}
tr:last-child td {
  border-bottom: 0;
}
td code {
  font-variant-ligatures: none;
  color: var(--host);
  white-space: nowrap;
}
@media (max-width: 860px) {
  .cards-sec {
    grid-template-columns: 1fr;
  }
}
</style>
