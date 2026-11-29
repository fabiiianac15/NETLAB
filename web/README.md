# NETLAB · web

Plataforma para aprender redes haciendo redes (MVP del documento `NETLAB_propuesta_plataforma_redes.docx`).

**Stack:** Vue 3 + Vite + TypeScript · GSAP (ScrollTrigger, SplitText, Draggable, Inertia) · Lenis · Prismic · Playwright.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build
npm run test:e2e     # Playwright: escritorio, móvil y reduced-motion
```

## Pantallas

| Ruta | Contenido |
| --- | --- |
| `/` | Hero con topología en parallax y cursor swarm, marquee de comandos, text reveal, encapsulación fijada con blobs gooey, troubleshooting con ink fill y pin horizontal, ruta con parallax, mesa de laboratorios arrastrables |
| `/ruta` | Mapa de 10 niveles con progreso |
| `/leccion/:slug` | Lección en 8 pasos (objetivo → resumen), diagrama SVG, comandos con copiar, reto y quiz |
| `/laboratorios` | Mesa arrastrable y lista filtrable por herramienta |
| `/laboratorio/:slug` | Pistas graduales, hipótesis obligatoria antes de la solución y verificación |
| `/glosario` | Flashcards arrastrables, buscador y filtros de Wireshark |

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
