import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { Draggable } from 'gsap/Draggable'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { reducedMotion } from '../composables/useMotion'

gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin)

export let lenis: Lenis | null = null

/** Lenis conduce el scroll; ScrollTrigger se actualiza con cada frame de Lenis. */
export function initSmoothScroll() {
  if (reducedMotion.value || lenis) return
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis?.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}

export function scrollTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true })
  else window.scrollTo(0, 0)
}

export { gsap, ScrollTrigger, SplitText, Draggable }
