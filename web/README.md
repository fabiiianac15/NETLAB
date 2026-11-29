# NETLAB · web

Plataforma para aprender redes haciendo redes (MVP del documento `NETLAB_propuesta_plataforma_redes.docx`).

**Stack:** Vue 3 + Vite + TypeScript · GSAP (ScrollTrigger, SplitText, Draggable, Inertia) · Lenis · Prismic · Playwright.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build
npm test             # Vitest: motor de simulación de red
npm run test:e2e     # Playwright: escritorio, móvil y reduced-motion
```

## Pantallas

| Ruta | Contenido |
| --- | --- |
| `/` | Hero con topología en parallax y cursor swarm, marquee de comandos, text reveal, encapsulación fijada con blobs gooey, troubleshooting con ink fill y pin horizontal, ruta con parallax, mesa de laboratorios arrastrables |
| `/ruta` | Mapa de 10 niveles con progreso |
| `/leccion/:slug` | Lección en 8 pasos (objetivo → resumen), diagrama SVG, comandos con copiar, reto y quiz |
| `/laboratorios` | Mesa arrastrable y lista filtrable por herramienta |
| `/laboratorio/:slug` | Laboratorio interactivo: topología animada, consola, captura en vivo y misión por pasos |
| `/glosario` | Flashcards arrastrables, buscador y filtros de Wireshark |

## Laboratorios interactivos

Cada laboratorio corre sobre un simulador de red didáctico (`src/sim/`) que calcula de verdad:
ARP, switching con VLAN de acceso, routing (redes conectadas y rutas estáticas), ICMP,
DHCP (DORA, con APIPA si no hay servidor) y TCP + HTTP. No sustituye a Packet Tracer:
modela lo necesario para que cada fallo sea verificable.

- **Topología animada**: cada trama viaja por el cable con su color de protocolo; el broadcast
  llega a todos los puertos; los descartes muestran una ✕ con el motivo; las tablas ARP/MAC
  se ven aprender.
- **Consola**: chips para no escribir, o comandos reales (Windows en hosts e IOS en routers y
  switches: `show ip interface brief`, `show vlan brief`, `conf t`, `interface fa0/3`,
  `switchport access vlan 20`, `ip address`, `shutdown`, `ping`…).
- **Captura**: lista estilo Wireshark, filtros de visualización (`arp`, `tcp.flags.syn == 1`,
  `ip.addr == …`, `&&`, `||`, `!`), detalle por capas y gráfico de flujo.
- **Misión**: predecir → probar → hipótesis → corregir → verificar, un paso visible a la vez.

Los escenarios están en `src/sim/scenarios.ts`, uno por `slug`. Un laboratorio de Prismic
sin escenario se muestra como guía en texto.

## Contenido (Prismic)

Sin configurar nada, la web usa `src/content/local.ts`. Para editar desde Prismic:

1. Crea un repositorio en prismic.io e importa los tipos de `prismic/customtypes/` (`lesson`, `lab`, `glossary_term`).
2. Copia `.env.example` a `.env` y define `VITE_PRISMIC_REPO` (y `VITE_PRISMIC_TOKEN` si es privado).

Si Prismic falla o un tipo no tiene documentos, se usa el contenido local de ese tipo.

Para subir de una vez el contenido local (5 lecciones, 5 laboratorios, 14 términos):

```bash
npm run prismic:migrate -- --dry-run                         # muestra qué se subiría
PRISMIC_WRITE_TOKEN=xxx npm run prismic:migrate              # crea la "Migration release"
PRISMIC_WRITE_TOKEN=xxx npm run prismic:migrate -- --publish # la crea y la publica
```

El token de escritura se genera en Settings → API & Security → Write APIs y nunca se guarda en el repositorio.

## Movimiento y accesibilidad

- Con `prefers-reduced-motion` se desactivan Lenis, el swarm, los pins y el scrub; todo el contenido queda visible.
- El cursor swarm solo se activa con puntero fino (no en táctil).
- Las tarjetas arrastrables también funcionan con teclado (enlaces, ← → y espacio en las flashcards).
- El progreso se guarda en `localStorage` (`netlab.progress.v1`).
