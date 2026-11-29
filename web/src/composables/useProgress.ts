import { reactive, watch } from 'vue'

interface Progress {
  lessons: Record<string, 'done'>
  labs: Record<string, { hintsUsed: number; hypothesis?: string; solved?: boolean }>
}

const KEY = 'netlab.progress.v1'

function read(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* almacenamiento no disponible: progreso solo en memoria */
  }
  return { lessons: {}, labs: {} }
}

const state = reactive<Progress>(read())
watch(state, (v) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* ignorado */
  }
})

export function useProgress() {
  return {
    state,
    completeLesson(slug: string) {
      state.lessons[slug] = 'done'
    },
    lab(slug: string) {
      state.labs[slug] ??= { hintsUsed: 0 }
      return state.labs[slug]
    },
  }
}
