<script setup lang="ts">
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import { initSmoothScroll, stopSmoothScroll } from './lib/scroll'

// Scroll suave en las páginas editoriales; nativo en el laboratorio.
const route = useRoute()
watch(
  () => route.name,
  (name) => (name === 'lab' ? stopSmoothScroll() : initSmoothScroll()),
  { immediate: true },
)
</script>

<template>
  <a class="skip-link" href="#main">Saltar al contenido</a>
  <SiteHeader />
  <main id="main">
    <RouterView v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="route.fullPath" />
      </Transition>
    </RouterView>
  </main>
  <SiteFooter />
</template>

<style>
.skip-link {
  position: fixed;
  top: -60px;
  left: 16px;
  z-index: 100;
  padding: 10px 14px;
  background: var(--ink);
  color: var(--paper);
  border-radius: 8px;
}
.skip-link:focus {
  top: 12px;
}
.page-enter-active {
  transition: opacity 320ms var(--ease-out), transform 320ms var(--ease-out), filter 320ms var(--ease-out);
}
.page-leave-active {
  transition: opacity 150ms ease-in;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(10px);
  filter: blur(4px);
}
.page-leave-to {
  opacity: 0;
}
</style>
