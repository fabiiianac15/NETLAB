import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { Draggable } from 'gsap/Draggable'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { reducedMotion } from '../composables/useMotion'

gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin)

export let lenis: Lenis | null = null

const tick = (t: number) => lenis?.raf(t * 1000)

/** Lenis conduce el scroll; ScrollTrigger se actualiza con cada frame de Lenis. */
export function initSmoothScroll() {
  if (reducedMotion.value || lenis) return
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
}

/**
 * Las pantallas tipo aplicación (el laboratorio) usan scroll nativo: tienen paneles
 * con su propio scroll y el foco por teclado debe poder desplazar la página.
 */
export function stopSmoothScroll() {
  if (!lenis) return
  gsap.ticker.remove(tick)
  lenis.destroy()
  lenis = null
}

export function scrollTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true })
  else window.scrollTo(0, 0)
}

export { gsap, ScrollTrigger, SplitText, Draggable }
