<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import LabWorkspace from '../components/lab/LabWorkspace.vue'
import LabDocument from '../components/lab/LabDocument.vue'
import { useContent } from '../composables/useContent'
import { scenarioFor } from '../sim/scenarios'

/**
 * Si el laboratorio tiene simulación, se abre el espacio de trabajo interactivo;
 * si no (por ejemplo, un laboratorio nuevo creado en Prismic), la guía en texto.
 */
const props = defineProps<{ slug: string }>()
const content = useContent()
const lab = computed(() => content.value.labs.find((l) => l.slug === props.slug))
const run = ref(0)
const scenario = computed(() => (run.value, scenarioFor(props.slug)))

watch(lab, (l) => l && (document.title = `${l.code} · ${l.title} · NETLAB`), { immediate: true })
</script>

<template>
  <LabWorkspace v-if="lab && scenario" :key="run" :lab="lab" :scenario="scenario" @reset="run++" />
  <LabDocument v-else :slug="slug" />
</template>
