<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap, SplitText } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'

/**
 * Text reveal ligado al scroll: cada palabra pasa de "tinta seca" (baja opacidad)
 * a tinta llena a medida que el párrafo cruza la pantalla. Las palabras marcadas
 * con *asteriscos* reciben el color de acento.
 */
const props = withDefaults(defineProps<{ text: string; tag?: string }>(), { tag: 'p' })

const el = ref<HTMLElement>()
let ctx: gsap.Context | null = null

const html = props.text.replace(/\*(.+?)\*/g, '<em class="accent">$1</em>')

onMounted(() => {
  if (!el.value || reducedMotion.value) return
  ctx = gsap.context(() => {
    const split = SplitText.create(el.value!, { type: 'words', wordsClass: 'w' })
    gsap.fromTo(
      split.words,
      { opacity: 0.14, filter: 'blur(3px)' },
      {
        opacity: 1,
        filter: 'blur(0px)',
        ease: 'none',
        stagger: 0.08,
        scrollTrigger: { trigger: el.value, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
      },
    )
  }, el.value)
})

onBeforeUnmount(() => ctx?.revert())
</script>

<template>
  <component :is="tag" ref="el" class="reveal" v-html="html" />
</template>

<style scoped>
.reveal :deep(.accent) {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 400;
  color: var(--packet);
}
</style>
