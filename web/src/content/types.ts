export type Tool = 'packet-tracer' | 'wireshark' | 'terminal'

export interface Level {
  n: number
  title: string
  modules: string
  outcome: string
}

export interface QuizQuestion {
  prompt: string
  options: string[]
  answer: number
  explanation: string
}

export interface CommandLine {
  cmd: string
  note: string
}

export interface Lesson {
  slug: string
  order: number
  level: number
  title: string
  minutes: number
  goal: string
  explanation: string[]
  analogy: string
  diagram: 'two-hosts' | 'devices' | 'osi' | 'arp' | 'ipv4'
  example: { title: string; lines: CommandLine[] }
  practice: string[]
  challenge: string
  check: string[]
  summary: string[]
  quiz: QuizQuestion[]
}

export interface Hint {
  text: string
}

export interface Lab {
  slug: string
  code: string
  title: string
  tool: Tool
  kind: 'guiado' | 'diagnóstico' | 'captura'
  objective: string
  topology: string
  symptom?: string
  steps: CommandLine[]
  questions: string[]
  hints: Hint[]
  hypotheses?: { id: string; label: string }[]
  rootCause?: string
  correctHypothesis?: string
  fix?: CommandLine[]
  verify: string[]
}

export interface Phase {
  n: number
  name: string
  question: string
  evidence: string
}

export interface Term {
  term: string
  definition: string
  tag: string
}

export interface Filter {
  expr: string
  shows: string
  use: string
}

export interface SiteContent {
  levels: Level[]
  lessons: Lesson[]
  labs: Lab[]
  phases: Phase[]
  glossary: Term[]
  filters: Filter[]
}
