import { createRouter, createWebHistory } from 'vue-router'
import { scrollTop } from './lib/scroll'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue'), meta: { title: 'NETLAB · Aprender redes haciendo redes' } },
    { path: '/ruta', name: 'ruta', component: () => import('./views/RouteView.vue'), meta: { title: 'Ruta de aprendizaje · NETLAB' } },
    { path: '/leccion/:slug', name: 'leccion', component: () => import('./views/LessonView.vue'), props: true },
    { path: '/laboratorios', name: 'labs', component: () => import('./views/LabsView.vue'), meta: { title: 'Laboratorios · NETLAB' } },
    { path: '/laboratorio/:slug', name: 'lab', component: () => import('./views/LabView.vue'), props: true },
    { path: '/glosario', name: 'glosario', component: () => import('./views/GlossaryView.vue'), meta: { title: 'Glosario · NETLAB' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.afterEach((to) => {
  scrollTop()
  if (to.meta.title) document.title = to.meta.title as string
})
