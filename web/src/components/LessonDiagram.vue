<script setup lang="ts">
import type { Lesson } from '../content/types'

/** Diagramas SVG simples para cada lección. Colores fijos por tipo de dispositivo. */
defineProps<{ kind: Lesson['diagram'] }>()
</script>

<template>
  <figure class="diagram">
    <svg v-if="kind === 'two-hosts'" viewBox="0 0 560 170" role="img" aria-label="PC-A y PC-B conectados a un switch, en la red 192.168.10.0/24">
      <path d="M90 85H280M280 85H470" class="link" />
      <g transform="translate(90 85)"><rect x="-26" y="-26" width="52" height="52" rx="12" class="host" /><text y="50">PC-A</text><text y="66" class="ip">192.168.10.10/24</text></g>
      <g transform="translate(280 85)"><rect x="-38" y="-18" width="76" height="36" rx="9" class="switch" /><text y="42">Switch</text></g>
      <g transform="translate(470 85)"><rect x="-26" y="-26" width="52" height="52" rx="12" class="host" /><text y="50">PC-B</text><text y="66" class="ip">192.168.10.20/24</text></g>
      <rect x="170" y="74" width="12" height="12" class="pkt" />
    </svg>

    <svg v-else-if="kind === 'devices'" viewBox="0 0 560 170" role="img" aria-label="PC-A, switch SW1, router R1 y servidor en otra red">
      <path d="M60 85H200M200 85H360M360 85H500" class="link" />
      <g transform="translate(60 85)"><rect x="-24" y="-24" width="48" height="48" rx="11" class="host" /><text y="46">PC-A</text><text y="62" class="ip">host</text></g>
      <g transform="translate(200 85)"><rect x="-36" y="-17" width="72" height="34" rx="9" class="switch" /><text y="42">SW1</text><text y="58" class="ip">capa 2 · MAC</text></g>
      <g transform="translate(360 85)"><circle r="26" class="router" /><text y="46">R1</text><text y="62" class="ip">capa 3 · IP</text></g>
      <g transform="translate(500 85)"><rect x="-24" y="-24" width="48" height="48" rx="11" class="host" /><text y="46">Server</text><text y="62" class="ip">otra red</text></g>
    </svg>

    <svg v-else-if="kind === 'osi'" viewBox="0 0 560 210" role="img" aria-label="Encapsulación: datos, segmento, paquete y trama">
      <g v-for="(r, i) in [
        { y: 10, label: 'Aplicación', parts: [['DATOS', 230, 'ink']] },
        { y: 60, label: 'Transporte', parts: [['TCP', 70, 'host'], ['DATOS', 230, 'ink']] },
        { y: 110, label: 'Red', parts: [['IP', 70, 'router'], ['TCP', 70, 'host'], ['DATOS', 230, 'ink']] },
        { y: 160, label: 'Enlace', parts: [['ETH', 70, 'switch'], ['IP', 70, 'router'], ['TCP', 70, 'host'], ['DATOS', 230, 'ink'], ['FCS', 40, 'switch']] },
      ]" :key="i" :transform="`translate(0 ${r.y})`">
        <text x="0" y="25" class="lbl">{{ r.label }}</text>
        <g :transform="`translate(${560 - r.parts.reduce((s, p) => s + (p[1] as number), 0)} 0)`">
          <template v-for="(p, j) in r.parts" :key="j">
            <rect :x="r.parts.slice(0, j).reduce((s, q) => s + (q[1] as number), 0)" y="4" :width="(p[1] as number) - 3" height="34" rx="6" :class="p[2] as string" />
            <text :x="r.parts.slice(0, j).reduce((s, q) => s + (q[1] as number), 0) + ((p[1] as number) - 3) / 2" y="26" class="in">{{ p[0] }}</text>
          </template>
        </g>
      </g>
    </svg>

    <svg v-else-if="kind === 'arp'" viewBox="0 0 560 200" role="img" aria-label="ARP: solicitud broadcast y respuesta unicast">
      <line x1="90" y1="30" x2="90" y2="190" class="life" /><line x1="470" y1="30" x2="470" y2="190" class="life" />
      <text x="90" y="20">PC-A</text><text x="470" y="20">PC-B</text>
      <path d="M90 80H462" class="msg req" /><path d="M462 80l-8 -5v10z" class="head req-h" />
      <text x="280" y="70" class="ip">ARP Request · ¿Quién tiene 192.168.10.20? · dst ff:ff:ff:ff:ff:ff</text>
      <path d="M470 140H98" class="msg rep" /><path d="M98 140l8 -5v10z" class="head rep-h" />
      <text x="280" y="130" class="ip">ARP Reply · 192.168.10.20 está en 00:1a:2b:3c:4d:5e · unicast</text>
    </svg>

    <svg v-else viewBox="0 0 560 190" role="img" aria-label="Operación AND entre dirección IP y máscara">
      <g class="bits">
        <text x="0" y="40" class="lbl">IP</text><text x="110" y="40">11000000.10101000.00001010.</text><text x="430" y="40" class="hostbits">00001010</text>
        <text x="0" y="80" class="lbl">Máscara /24</text><text x="110" y="80">11111111.11111111.11111111.</text><text x="430" y="80" class="hostbits">00000000</text>
        <line x1="110" y1="96" x2="520" y2="96" class="link" />
        <text x="0" y="128" class="lbl">Red</text><text x="110" y="128">192.168.10.</text><text x="430" y="128" class="hostbits">0</text>
        <text x="110" y="170" class="ip">parte de red</text><text x="430" y="170" class="ip">parte de host</text>
      </g>
    </svg>
  </figure>
</template>

<style scoped>
.diagram {
  margin: 0;
  padding: clamp(18px, 3vw, 32px);
  border-radius: var(--r-lg);
  background: var(--paper-2);
  border: 1px solid var(--line);
}
svg {
  width: 100%;
  height: auto;
  overflow: visible;
}
text {
  font: 600 13px var(--font-sans);
  text-anchor: middle;
  fill: var(--ink);
}
.ip {
  font: 500 10.5px var(--font-mono);
  fill: var(--mute);
}
.lbl {
  text-anchor: start;
  font: 500 11px var(--font-mono);
  fill: var(--mute);
}
.in {
  font: 600 11px var(--font-mono);
  fill: var(--paper);
}
.link {
  stroke: var(--ink);
  stroke-width: 2;
  fill: none;
}
.host { fill: var(--host); }
.switch { fill: var(--switch); }
.router { fill: var(--router); }
.ink { fill: var(--ink); }
.pkt { fill: var(--packet); }
.life { stroke: var(--line); stroke-width: 2; stroke-dasharray: 4 4; }
.msg { stroke-width: 2; fill: none; }
.req { stroke: var(--packet); stroke-dasharray: 6 4; }
.req-h { fill: var(--packet); }
.rep { stroke: var(--switch); }
.rep-h { fill: var(--switch); }
.bits text:not(.lbl):not(.ip) {
  text-anchor: start;
  font: 500 15px var(--font-mono);
}
.bits .hostbits {
  fill: var(--packet);
}
.bits .ip {
  text-anchor: start;
}
</style>
