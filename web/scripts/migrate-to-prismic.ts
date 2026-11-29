/**
 * Sube el contenido de src/content/local.ts a Prismic como documentos.
 *
 *   PRISMIC_WRITE_TOKEN=xxx node scripts/migrate-to-prismic.ts            # crea la Migration release
 *   PRISMIC_WRITE_TOKEN=xxx node scripts/migrate-to-prismic.ts --publish  # además la publica
 *   node scripts/migrate-to-prismic.ts --dry-run                          # solo muestra qué subiría
 *
 * Variables opcionales: PRISMIC_REPO (por defecto VITE_PRISMIC_REPO de .env) y PRISMIC_LANG (en-us).
 */
import { readFileSync } from 'node:fs'
import * as prismic from '@prismicio/client'
import { local } from '../src/content/local.ts'

const args = new Set(process.argv.slice(2))
const dryRun = args.has('--dry-run')
const publish = args.has('--publish')

function envFile(key: string) {
  try {
    const line = readFileSync(new URL('../.env', import.meta.url), 'utf8')
      .split('\n')
      .find((l) => l.startsWith(`${key}=`))
    return line?.slice(key.length + 1).trim() || undefined
  } catch {
    return undefined
  }
}

const repo = process.env.PRISMIC_REPO ?? envFile('VITE_PRISMIC_REPO')
const token = process.env.PRISMIC_WRITE_TOKEN
const lang = process.env.PRISMIC_LANG ?? 'en-us'

const heading = (text: string) => [{ type: 'heading1', text, spans: [] }]
const paragraphs = (list: string[]) => list.map((text) => ({ type: 'paragraph', text, spans: [] }))
const items = (list: string[]) => list.map((item) => ({ item }))

const docs = [
  ...local.lessons.map((l) => ({
    title: `Lección ${l.order} · ${l.title}`,
    doc: {
      type: 'lesson',
      uid: l.slug,
      lang,
      data: {
        title: heading(l.title),
        order: l.order,
        level: l.level,
        minutes: l.minutes,
        goal: l.goal,
        explanation: paragraphs(l.explanation),
        analogy: l.analogy,
        diagram: l.diagram,
        example_title: l.example.title,
        example_lines: l.example.lines,
        practice: items(l.practice),
        challenge: l.challenge,
        check: items(l.check),
        summary: items(l.summary),
        quiz: l.quiz.map((q) => ({ prompt: q.prompt, options: q.options.join('\n'), answer: q.answer, explanation: q.explanation })),
      },
    },
  })),
  ...local.labs.map((l) => ({
    title: `${l.code} · ${l.title}`,
    doc: {
      type: 'lab',
      uid: l.slug,
      lang,
      data: {
        title: heading(l.title),
        code: l.code,
        tool: l.tool,
        kind: l.kind,
        objective: l.objective,
        topology: l.topology,
        symptom: l.symptom ?? '',
        steps: l.steps,
        questions: items(l.questions),
        hints: l.hints.map((h) => ({ text: h.text })),
        hypotheses: l.hypotheses ?? [],
        correct_hypothesis: l.correctHypothesis ?? '',
        root_cause: l.rootCause ?? '',
        fix: l.fix ?? [],
        verify: items(l.verify),
      },
    },
  })),
  ...local.glossary.map((t) => ({
    title: t.term,
    doc: { type: 'glossary_term', lang, data: { term: t.term, definition: t.definition, tag: t.tag } },
  })),
]

const count = (type: string) => docs.filter((d) => d.doc.type === type).length
console.log(`Repositorio: ${repo ?? '(sin definir)'} · idioma: ${lang}`)
console.log(`Documentos: ${count('lesson')} lecciones, ${count('lab')} laboratorios, ${count('glossary_term')} términos`)

if (dryRun) {
  docs.forEach((d) => console.log(`  - [${d.doc.type}] ${d.title}`))
  process.exit(0)
}
if (!repo) throw new Error('Falta el repositorio: define VITE_PRISMIC_REPO en .env o PRISMIC_REPO')
if (!token) throw new Error('Falta PRISMIC_WRITE_TOKEN (Settings → API & Security → Write APIs)')

const client = prismic.createWriteClient(repo, { writeToken: token })
const migration = prismic.createMigration()
// El tipo genérico de PendingPrismicDocument es estricto con los campos; los datos ya siguen los custom types.
docs.forEach((d) => migration.createDocument(d.doc as never, d.title))

await client.migrate(migration, {
  reporter: (e) => {
    if (e.type === 'documents:created') console.log(`Creados ${e.data.created} documentos`)
    if (e.type === 'end') console.log('Migration release lista en Prismic')
  },
})

if (publish) {
  const result = await client.publishMigrationRelease()
  console.log('Publicado:', result)
} else {
  console.log('Revisa "Migration release" en Prismic y publícala desde allí (o vuelve a ejecutar con --publish).')
}
