<script setup lang="ts">
import { computed } from 'vue'
import Tag from 'primevue/tag'
import { getStockStatus } from '@/services/estoque.service'

const props = defineProps<{ quantity: number; minimum: number; showLabel?: boolean }>()
const status = computed(() => getStockStatus(props.quantity, props.minimum))
const formattedQuantity = computed(() =>
  props.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 3 }),
)
</script>

<template>
  <span class="inline-flex flex-wrap items-center gap-2">
    <span v-if="showLabel">Estoque atual:</span>
    <Tag
      :severity="status.severity"
      :value="formattedQuantity"
      :title="status.label"
      :aria-label="'Estoque atual: ' + formattedQuantity + '. ' + status.label"
    />
  </span>
</template>
