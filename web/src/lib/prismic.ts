import * as prismic from '@prismicio/client'
import { local } from '../content/local'
import type { Lab, Lesson, SiteContent, Term } from '../content/types'

/**
 * Prismic es la fuente de contenido editorial. Si no hay repositorio configurado
 * (VITE_PRISMIC_REPO) o la petición falla, NETLAB usa el contenido local versionado
 * en Git, así la web nunca queda vacía.
 */
const repo = import.meta.env.VITE_PRISMIC_REPO as string | undefined
const accessToken = import.meta.env.VITE_PRISMIC_TOKEN as string | undefined

export const prismicEnabled = Boolean(repo)

export const client = repo ? prismic.createClient(repo, { accessToken }) : null

type Doc = prismic.PrismicDocument<Record<string, any>>

const text = (f: prismic.RichTextField | null | undefined) => (f ? prismic.asText(f) : '')
const paragraphs = (f: prismic.RichTextField | null | undefined) =>
  (f ?? []).filter((b: any) => 'text' in b).map((b: any) => b.text as string)
const lines = (g: any[] | undefined) => (g ?? []).map((r) => ({ cmd: r.cmd ?? '', note: r.note ?? '' }))
const list = (g: any[] | undefined, key = 'item') => (g ?? []).map((r) => String(r[key] ?? ''))

function toLesson(d: Doc): Lesson {
  const x = d.data
  return {
    slug: d.uid ?? d.id,
    order: Number(x.order ?? 0),
    level: Number(x.level ?? 1),
    title: text(x.title),
    minutes: Number(x.minutes ?? 10),
    goal: x.goal ?? '',
    explanation: paragraphs(x.explanation),
    analogy: x.analogy ?? '',
    diagram: x.diagram ?? 'two-hosts',
    example: { title: x.example_title ?? '', lines: lines(x.example_lines) },
    practice: list(x.practice),
    challenge: x.challenge ?? '',
    check: list(x.check),
    summary: list(x.summary),
    quiz: (x.quiz ?? []).map((q: any) => ({
      prompt: q.prompt ?? '',
      options: String(q.options ?? '').split('\n').filter(Boolean),
      answer: Number(q.answer ?? 0),
      explanation: q.explanation ?? '',
    })),
  }
}

function toLab(d: Doc): Lab {
  const x = d.data
  return {
    slug: d.uid ?? d.id,
    code: x.code ?? '',
    title: text(x.title),
    tool: x.tool ?? 'packet-tracer',
    kind: x.kind ?? 'guiado',
    objective: x.objective ?? '',
    topology: x.topology ?? '',
    symptom: x.symptom || undefined,
    steps: lines(x.steps),
    questions: list(x.questions),
    hints: list(x.hints, 'text').map((t) => ({ text: t })),
    hypotheses: (x.hypotheses ?? []).map((h: any) => ({ id: h.id, label: h.label })),
    correctHypothesis: x.correct_hypothesis || undefined,
    rootCause: x.root_cause || undefined,
    fix: lines(x.fix),
    verify: list(x.verify),
  }
}

function toTerm(d: Doc): Term {
  return { term: d.data.term ?? '', definition: d.data.definition ?? '', tag: d.data.tag ?? '' }
}

async function fetchType<T>(type: string, map: (d: Doc) => T): Promise<T[] | null> {
  if (!client) return null
  try {
    const docs = await client.getAllByType(type)
    return docs.length ? docs.map(map) : null
  } catch (err) {
    console.warn(`[netlab] Prismic "${type}" no disponible, uso contenido local`, err)
    return null
  }
}

let cache: Promise<SiteContent> | null = null

export function loadContent(): Promise<SiteContent> {
  cache ??= (async () => {
    const [lessons, labs, glossary] = await Promise.all([
      fetchType('lesson', toLesson),
      fetchType('lab', toLab),
      fetchType('glossary_term', toTerm),
    ])
    return {
      ...local,
      lessons: (lessons ?? local.lessons).sort((a, b) => a.order - b.order),
      labs: labs ?? local.labs,
      glossary: glossary ?? local.glossary,
    }
  })()
  return cache
}
