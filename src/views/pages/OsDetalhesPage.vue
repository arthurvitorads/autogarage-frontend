<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import ManutOrdemServicoDialog from '@/components/dialogs/ManutOrdemServicoDialog.vue'
import { usePageLoad } from '@/composables/usePageLoad'
import { useOrdemServicoStore } from '@/stores/ordem-servico.store'

const route = useRoute()
const router = useRouter()
const store = useOrdemServicoStore()
const codigo = computed(() => String(route.params.id))
const ordem = computed(() => store.ordens.find((item) => String(item.cn_ordem) === codigo.value))

function voltar() {
  return router.push({ name: 'ordem-servico-painel' })
}

usePageLoad(async () => {
  await Promise.all([store.loadOrder(codigo.value), store.loadParametros()])
})
</script>

<template>
  <ManutOrdemServicoDialog v-if="ordem" :visible="true" :order="ordem" @update:visible="voltar" />
  <Button
    v-else
    label="Voltar ao painel"
    icon="pi pi-arrow-left"
    severity="secondary"
    @click="voltar"
  />
</template>
