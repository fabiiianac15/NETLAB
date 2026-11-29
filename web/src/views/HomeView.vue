<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import CursorSwarm from '../components/CursorSwarm.vue'
import HeroTopology from '../components/HeroTopology.vue'
import MarqueeRow from '../components/MarqueeRow.vue'
import TextReveal from '../components/TextReveal.vue'
import EncapsulationPin from '../components/EncapsulationPin.vue'
import TroubleshootPin from '../components/TroubleshootPin.vue'
import LabDeck from '../components/LabDeck.vue'
import InkLink from '../components/InkLink.vue'
import { useContent } from '../composables/useContent'
import { gsap, ScrollTrigger, SplitText } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'

const content = useContent()

const commands = ['ping 192.168.10.20', 'show ip interface brief', 'show vlan brief', 'arp -a', 'show ip route', 'tracert 192.168.20.10', 'show interfaces trunk', 'ipconfig /renew']
const filters = ['arp', 'icmp', 'dns', 'dhcp', 'tcp.flags.syn == 1', 'ip.addr == 192.168.10.10', 'tcp.port == 443', 'udp']

const root = ref<HTMLElement>()
let ctx: gsap.Context | null = null

onMounted(() => {
  if (reducedMotion.value) return
  ctx = gsap.context(() => {
    // Entrada del titular: líneas que suben desde una máscara
    const split = SplitText.create('.hero h1', { type: 'lines', mask: 'lines', linesClass: 'line' })
    gsap.from(split.lines, { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.09, delay: 0.1 })
    gsap.from('.hero .lede, .hero .ctas', { autoAlpha: 0, y: 16, duration: 0.8, ease: 'power3.out', stagger: 0.08, delay: 0.5 })

    // Parallax en los números grandes de la ruta
    gsap.utils.toArray<HTMLElement>('.lv-n').forEach((n) => {
      gsap.fromTo(n, { yPercent: 35 }, { yPercent: -35, ease: 'none', scrollTrigger: { trigger: n.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } })
    })
    // Las filas de la ruta aparecen al entrar
    ScrollTrigger.batch('.lv', {
      start: 'top 88%',
      onEnter: (els) => gsap.from(els, { autoAlpha: 0, y: 24, stagger: 0.05, duration: 0.6, ease: 'power3.out' }),
      once: true,
    })
  }, root.value)
})
onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <div ref="root" class="home">
    <!-- HERO -->
    <section class="hero" aria-labelledby="hero-title">
      <CursorSwarm />
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Plataforma de laboratorios de redes · Packet Tracer · Wireshark</p>
          <h1 id="hero-title">Aprender redes<br /><span class="serif">haciendo</span> redes.</h1>
          <p class="lede">
            Explicaciones visuales, simulaciones guiadas, capturas de paquetes y retos de diagnóstico. No se trata de
            memorizar comandos: vas a poder explicar por qué una red funciona y por qué falla.
          </p>
          <div class="ctas">
            <InkLink to="/leccion/que-es-una-red">Empezar por el primer ping</InkLink>
            <RouterLink to="/ruta" class="btn btn--ghost">Ver la ruta completa</RouterLink>
          </div>
        </div>
        <div class="hero-art">
          <HeroTopology />
        </div>
      </div>
    </section>

    <!-- MARQUEE -->
    <section class="marquees" aria-label="Comandos y filtros que vas a usar">
      <MarqueeRow :items="commands" :speed="55" class="mq mq--ink">
        <template #default="{ item }"><span class="prompt">R1#</span>&nbsp;{{ item }}</template>
      </MarqueeRow>
      <MarqueeRow :items="filters" :speed="40" reverse class="mq mq--light" />
    </section>

    <!-- TEXT REVEAL -->
    <section class="manifesto wrap">
      <p class="eyebrow">Principio pedagógico</p>
      <TextReveal
        class="big"
        text="Primero *entender*, después configurar, finalmente *diagnosticar.* Antes de ejecutar una prueba, predices qué va a ocurrir. Un ejercicio solo se da por resuelto cuando se ha verificado."
      />
    </section>

    <!-- PINNED + GOOEY -->
    <EncapsulationPin />

    <!-- INK FILL + PINNED HORIZONTAL -->
    <TroubleshootPin :phases="content.phases" />

    <!-- RUTA (parallax) -->
    <section class="levels wrap" aria-labelledby="lv-title">
      <header class="sec-head">
        <p class="eyebrow">Ruta curricular</p>
        <h2 id="lv-title">Diez niveles, de dos PC<br /><span class="serif">a un proyecto integrador.</span></h2>
      </header>
      <ol class="lv-list">
        <li v-for="lv in content.levels" :key="lv.n" class="lv">
          <span class="lv-n serif tnum" aria-hidden="true">{{ lv.n }}</span>
          <div class="lv-body">
            <h3>{{ lv.title }}</h3>
            <p class="mods">{{ lv.modules }}</p>
          </div>
          <p class="lv-out">{{ lv.outcome }}</p>
        </li>
      </ol>
      <div class="levels-cta">
        <InkLink to="/ruta">Abrir el mapa de aprendizaje</InkLink>
      </div>
    </section>

    <!-- DRAGGABLE -->
    <section class="bench-sec wrap" aria-labelledby="bench-title">
      <header class="sec-head split">
        <div>
          <p class="eyebrow">Laboratorios</p>
          <h2 id="bench-title">Tu mesa de trabajo.</h2>
        </div>
        <p class="aside">
          Cada práctica tiene objetivo, topología, comandos explicados y una comprobación final. Los de diagnóstico no
          muestran la solución hasta que registras tu hipótesis.
        </p>
      </header>
      <LabDeck :labs="content.labs" />
    </section>

    <!-- CTA -->
    <section class="final" data-dark>
      <div class="wrap final-inner">
        <h2>¿Por qué el primer ping<br /><span class="serif">pierde un paquete?</span></h2>
        <p>La respuesta está en ARP. La encuentras en la lección 1, en unos 12 minutos.</p>
        <InkLink to="/leccion/que-es-una-red" variant="light">Ir a la lección 1</InkLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  min-height: 100svh;
  display: flex;
  align-items: center;
  padding-block: 120px 60px;
  overflow: hidden;
}
.hero-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(24px, 4vw, 64px);
  align-items: center;
}
h1 {
  font-size: clamp(3rem, 6.2vw, 6.6rem);
  letter-spacing: -0.045em;
  line-height: 0.94;
  margin-block: 22px 28px;
}
h1 .serif {
  color: var(--packet);
  padding-right: 0.04em;
}
h1 :deep(.line) {
  padding-bottom: 0.06em;
}
.lede {
  max-width: 46ch;
  font-size: 1.1rem;
  color: var(--ink-3);
}
.ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 34px;
}
.ctas .btn--ghost {
  min-height: 52px;
  padding: 0 22px;
}
.hero-art {
  max-width: 640px;
  justify-self: end;
  width: 100%;
}

.marquees {
  display: grid;
  gap: 0;
  transform: rotate(-1.5deg);
  margin-block: 40px 60px;
}
.mq {
  padding-block: 18px;
  font-family: var(--font-mono);
  font-size: clamp(1rem, 2vw, 1.5rem);
  font-variant-ligatures: none;
}
.mq--ink {
  background: var(--ink);
  color: var(--paper);
}
.mq--light {
  background: var(--packet);
  color: var(--paper);
}
.prompt {
  color: var(--router);
}

.manifesto {
  padding-block: 14vh;
}
.big {
  margin-top: 26px;
  font-size: clamp(2rem, 4.4vw, 4rem);
  line-height: 1.08;
  letter-spacing: -0.03em;
  max-width: 22ch;
  text-wrap: balance;
}

.sec-head {
  margin-bottom: 48px;
}
.sec-head h2 {
  font-size: clamp(2.4rem, 5vw, 4.4rem);
  margin-top: 14px;
}
.sec-head.split {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 32px;
  flex-wrap: wrap;
}
.aside {
  max-width: 40ch;
  color: var(--mute);
}

.levels {
  padding-block: 18vh 10vh;
}
.lv-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.lv {
  position: relative;
  display: grid;
  grid-template-columns: 120px minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding-block: 26px;
  border-top: 1px solid var(--line);
  overflow: hidden;
}
.lv:last-child {
  border-bottom: 1px solid var(--line);
}
.lv-n {
  font-size: clamp(3.6rem, 7vw, 6rem);
  line-height: 1;
  color: var(--ink);
  opacity: 0.16;
  will-change: transform;
}
.lv h3 {
  font-size: clamp(1.4rem, 2.2vw, 2rem);
}
.mods {
  margin-top: 6px;
  color: var(--mute);
  font-size: 0.95rem;
}
.lv-out {
  color: var(--ink-3);
  font-size: 0.95rem;
}
.levels-cta {
  margin-top: 40px;
}

.bench-sec {
  padding-block: 8vh 16vh;
}

.final {
  background: var(--ink);
  color: var(--paper);
  padding-block: 18vh;
}
.final-inner {
  display: grid;
  gap: 24px;
  justify-items: start;
}
.final h2 {
  font-size: clamp(2.6rem, 6vw, 5.6rem);
}
.final .serif {
  color: var(--packet);
}
.final p {
  color: var(--mute-on-ink);
  max-width: 44ch;
  margin-bottom: 12px;
}

@media (max-width: 960px) {
  .hero-grid {
    grid-template-columns: 1fr;
  }
  .hero-art {
    justify-self: stretch;
  }
  .lv {
    grid-template-columns: 64px 1fr;
  }
  .lv-out {
    grid-column: 2;
  }
}
</style>
