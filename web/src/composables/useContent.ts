import { shallowRef } from 'vue'
import { local } from '../content/local'
import { loadContent } from '../lib/prismic'
import type { SiteContent } from '../content/types'

// Arranca con el contenido local (render inmediato) y se reemplaza si Prismic responde.
const content = shallowRef<SiteContent>(local)
let started = false

export function useContent() {
  if (!started) {
    started = true
    loadContent().then((c) => (content.value = c))
  }
  return content
}
