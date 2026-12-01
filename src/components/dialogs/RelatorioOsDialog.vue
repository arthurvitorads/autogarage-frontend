<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import MultiSelect from 'primevue/multiselect'
import type { IDialogProps } from '@/interface/dialog'
import { dateInterval, last30Days } from '@/services/date-range.service'
import { getParametrosRelatorioOs, getRelatorioOs } from '@/services/relatorio-os.service'
import { imprimirRelatorioOs } from '@/services/impressao.service'
import { statusOrdens } from '@/services/ordem-servico.service'
import { useAppToast } from '@/services/toast.service'
import { useUtilStore } from '@/stores/util.store'

const props = defineProps<IDialogProps>()
const emit = defineEmits<{ 'update:visible': [visible: boolean] }>()
const utilStore = useUtilStore()
const { showError, showWarn } = useAppToast()
const parametros = ref<Awaited<ReturnType<typeof getParametrosRelatorioOs>>['dados']>()
const periodo = ref<(Date | null)[] | null>(last30Days())
const status = ref<string[]>([])
const cliente = ref<string[]>([])
const marca = ref<string[]>([])
const modelo = ref<string[]>([])
const carregando = ref(false)
const imprimindo = ref(false)
const marcas = computed(() => parametros.value?.marcas.map((registro) => registro.an_marca) ?? [])
const modelos = computed(() => {
  const opcoes =
    parametros.value?.marcas.filter(
      (registro) => !marca.value.length || marca.value.includes(registro.an_marca),
    ) ?? []
  return [
    ...new Set(opcoes.flatMap((registro) => registro.modelos.map((item) => item.an_descr))),
  ].sort((a, b) => a.localeCompare(b, 'pt-BR'))
})

function alterarMarca(valor: string[]) {
  marca.value = valor
  modelo.value = modelo.value.filter((item) => modelos.value.includes(item))
}

watch(
  () => props.visible,
  async (visible, _, onCleanup) => {
    if (!visible) return
    let ativo = true
    onCleanup(() => {
      ativo = false
    })
    carregando.value = true
    try {
      const { dados } = await getParametrosRelatorioOs()
      if (ativo) parametros.value = dados
    } catch (error) {
      if (ativo) showError(utilStore.normalizeError(error))
    } finally {
      if (ativo) carregando.value = false
    }
  },
)

async function imprimir() {
  if (imprimindo.value || carregando.value) return
  const datas = periodo.value ?? []
  const intervalo = dateInterval(datas)
  if (datas.length && !intervalo) {
    showWarn('Selecione a data inicial e a data final.')
    return
  }

  const filtros = {
    ...intervalo,
    ...(status.value.length ? { status: status.value } : {}),
    ...(cliente.value.length ? { cn_pessoa: cliente.value } : {}),
    ...(marca.value.length ? { an_marca: marca.value } : {}),
    ...(modelo.value.length ? { an_modelo: modelo.value } : {}),
  }
  if (!Object.keys(filtros).length) {
    showWarn('Informe pelo menos um filtro.')
    return
  }

  const filtrosImpressos = [
    [
      'Período',
      intervalo ? datas.map((data) => data?.toLocaleDateString('pt-BR')).join(' a ') : '',
    ],
    [
      'Status',
      statusOrdens
        .filter((item) => status.value.includes(item.value))
        .map((item) => item.label)
        .join(', '),
    ],
    [
      'Cliente',
      parametros.value?.clientes
        .filter((item) => cliente.value.includes(item.cn_pessoa))
        .map((item) => item.an_cliente)
        .join(', ') ?? '',
    ],
    ['Marca', marca.value.join(', ')],
    ['Modelo', modelo.value.join(', ')],
  ] as const
  const usuario = utilStore.user?.an_nome || utilStore.user?.an_email || 'Usuário não identificado'
  imprimindo.value = true
  utilStore.setLoading(true)
  try {
    const ordens = await getRelatorioOs(filtros)
    await imprimirRelatorioOs(ordens, filtrosImpressos, usuario)
  } catch (error) {
    showError(utilStore.normalizeError(error))
  } finally {
    utilStore.setLoading(false)
    imprimindo.value = false
  }
}
</script>

<template>
  <Dialog
    :visible="visible"
    header="Relatório de O.S"
    modal
    :closable="!imprimindo"
    :closeOnEscape="!imprimindo"
    :style="{ width: '48rem', maxWidth: '95vw' }"
    @update:visible="emit('update:visible', $event)"
  >
    <form
      class="grid gap-4 pt-2 sm:grid-cols-2"
      id="relatorio-os-filtros"
      @submit.prevent="imprimir"
    >
      <FloatLabel variant="on">
        <DatePicker
          inputId="relatorio-os-periodo"
          v-model="periodo"
          selectionMode="range"
          dateFormat="dd/mm/yy"
          :manualInput="false"
          showIcon
          showClear
          fluid
        />
        <label for="relatorio-os-periodo">Período</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <MultiSelect
          inputId="relatorio-os-status"
          v-model="status"
          :options="statusOrdens"
          optionLabel="label"
          optionValue="value"
          filter
          :maxSelectedLabels="2"
          showClear
          fluid
        />
        <label for="relatorio-os-status">Status</label>
      </FloatLabel>
      <FloatLabel variant="on" class="sm:col-span-2">
        <MultiSelect
          inputId="relatorio-os-cliente"
          v-model="cliente"
          :options="parametros?.clientes ?? []"
          optionLabel="an_cliente"
          optionValue="cn_pessoa"
          :loading="carregando"
          filter
          :maxSelectedLabels="2"
          showClear
          fluid
        />
        <label for="relatorio-os-cliente">Cliente</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <MultiSelect
          inputId="relatorio-os-marca"
          :modelValue="marca"
          :options="marcas"
          :loading="carregando"
          filter
          :maxSelectedLabels="2"
          showClear
          fluid
          @update:modelValue="alterarMarca"
        />
        <label for="relatorio-os-marca">Marca</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <MultiSelect
          inputId="relatorio-os-modelo"
          v-model="modelo"
          :options="modelos"
          :loading="carregando"
          filter
          :maxSelectedLabels="2"
          showClear
          fluid
        />
        <label for="relatorio-os-modelo">Modelo</label>
      </FloatLabel>
    </form>
    <template #footer>
      <Button
        type="button"
        label="Fechar"
        severity="secondary"
        :disabled="imprimindo"
        @click="emit('update:visible', false)"
      />
      <Button
        type="submit"
        form="relatorio-os-filtros"
        label="Imprimir"
        icon="pi pi-print"
        :loading="imprimindo"
        :disabled="carregando"
      />
    </template>
  </Dialog>
</template>
