import { ref } from 'vue'

const query = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
export const reducedMotion = ref(query?.matches ?? false)
query?.addEventListener('change', (e) => (reducedMotion.value = e.matches))

export const finePointer = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
