<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap, ScrollTrigger } from '../lib/scroll'
import { reducedMotion } from '../composables/useMotion'

/**
 * Marquee infinito. La velocidad base se acelera con la velocidad de scroll
 * y cambia de sentido cuando el usuario sube, así se siente atado al documento.
 */
const props = withDefaults(defineProps<{ items: string[]; speed?: number; reverse?: boolean }>(), {
  speed: 40,
  reverse: false,
})

const track = ref<HTMLElement>()
let tween: gsap.core.Tween | null = null
let st: ScrollTrigger | null = null

onMounted(() => {
  if (!track.value || reducedMotion.value) return
  const half = track.value.scrollWidth / 2
  const dir = props.reverse ? 1 : -1
  gsap.set(track.value, { x: props.reverse ? -half : 0 })
  tween = gsap.to(track.value, {
    x: props.reverse ? 0 : -half,
    duration: half / props.speed,
    ease: 'none',
    repeat: -1,
  })
  st = ScrollTrigger.create({
    onUpdate(self) {
      const v = self.getVelocity() / 300
      const boost = gsap.utils.clamp(-6, 6, v) * dir * -1
      gsap.to(tween!, { timeScale: (self.direction === 1 ? 1 : -1) + boost * 0.4, duration: 0.25, overwrite: true })
      gsap.to(tween!, { timeScale: self.direction === 1 ? 1 : -1, duration: 1.2, delay: 0.25 })
    },
  })
})

onBeforeUnmount(() => {
  tween?.kill()
  st?.kill()
})
</script>

<template>
  <div class="marquee" :aria-label="items.join(', ')" role="marquee">
    <div ref="track" class="track" aria-hidden="true">
      <template v-for="copy in 2" :key="copy">
        <span v-for="(item, i) in items" :key="`${copy}-${i}`" class="item">
          <slot :item="item">{{ item }}</slot>
          <i class="sep" />
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.marquee {
  overflow: hidden;
  white-space: nowrap;
}
.track {
  display: inline-flex;
  will-change: transform;
}
.item {
  display: inline-flex;
  align-items: center;
}
.sep {
  display: inline-block;
  width: 0.32em;
  height: 0.32em;
  margin-inline: 0.7em;
  background: currentColor;
  opacity: 0.35;
}
</style>
