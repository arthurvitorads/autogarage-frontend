<script setup lang="ts">
import type { IAdmVenda } from '@/interface/tables'
import { ref, watch, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import FiltroData from '@/components/field/FiltroData.vue'
import { currentMonthDates, dateInterval } from '@/services/date-range.service'
import GridPage from '@/components/pages/GridPage.vue'
import ManutVendaDialog from '@/components/dialogs/ManutVendaDialog.vue'
import { useConfirmacao } from '@/composables/useConfirmacao'
import { usePageLoad } from '@/composables/usePageLoad'
import { getSalesPage, getSale, movimentarVenda, statusVenda } from '@/services/faturamento.service'
import { useAppToast } from '@/services/toast.service'
import { formatCurrencyOrdem } from '@/services/ordem-servico.service'
import { formatDateTime } from '@/services/util.service'
import { useUtilStore } from '@/stores/util.store'
import config from '@/config/VendaPageConfig.json'

const route = useRoute()
const grid = useTemplateRef('grid')
const filter = ref('')
const statusInicial = statusVenda.find(({ value }) => value === route.query.status)?.value ?? null
const status = ref<IAdmVenda['ca_status'] | null>(statusInicial)
const statusAplicado = ref<IAdmVenda['ca_status'] | null>(statusInicial)
const { inicio, fim } = route.query
const dates = ref<(Date | null)[]>(
  typeof inicio === 'string' && typeof fim === 'string' &&
    Number.isFinite(Date.parse(inicio)) && Number.isFinite(Date.parse(fim)) &&
    Date.parse(inicio) <= Date.parse(fim)
    ? [new Date(inicio), new Date(fim)]
    : currentMonthDates(),
)
const periodoAplicado = ref(dateInterval(dates.value))
const manutSaleVisible = ref(false)
const somenteConsulta = ref(false)
const selectSale = ref<IAdmVenda | null>(null)
const { canWrite, normalizeError, setLoading } = useUtilStore()
const { showError, showSuccess } = useAppToast()
const confirmar = useConfirmacao()

function novo() {
  selectSale.value = null
  somenteConsulta.value = false
  manutSaleVisible.value = true
}

function abrirVenda(sale: IAdmVenda, consulta = false) {
  selectSale.value = sale
  somenteConsulta.value = consulta || sale.ca_status !== 'ABERTA' || !canWrite('FATURAMENTO')
  manutSaleVisible.value = true
}

function carregarGrid(page: number, limit: number, search: string) {
  return getSalesPage(page, limit, search, statusAplicado.value, periodoAplicado.value)
}

function pesquisar() {
  const periodo = dateInterval(dates.value)
  if (!periodo) return
  periodoAplicado.value = periodo
  statusAplicado.value = status.value
  return grid.value?.loadGrid(filter.value.trim())
}

async function carregarVendaVinculada() {
  if (typeof route.query.venda !== 'string') return
  setLoading(true)
  try {
    const { dados } = await getSale(route.query.venda)
    abrirVenda(dados)
  } catch (error) {
    showError(normalizeError(error))
  } finally {
    setLoading(false)
  }
}

watch(() => route.query.venda, carregarVendaVinculada)
usePageLoad(async () => {
  await grid.value?.loadGrid()
  await carregarVendaVinculada()
})

function acaoVisivel(acao: string, venda: IAdmVenda) {
  if (acao === 'details') return venda.ca_status !== 'ABERTA' || !canWrite('FATURAMENTO')
  if (!canWrite('FATURAMENTO')) return false
  if (venda.ca_status === 'ABERTA') return acao === 'bill' || acao === 'cancel'
  return venda.ca_status === 'FATURADA' && acao === 'reverse'
}

async function acaoGrid({ action, data }: { action: string; data: IAdmVenda }) {
  if (action === 'details' || action === 'bill') {
    abrirVenda(data, action === 'details')
    return
  }
  if ((action !== 'cancel' && action !== 'reverse') || !(await confirmar())) return
  setLoading(true)
  try {
    const { dados } = await movimentarVenda(
      data.cn_venda,
      action === 'cancel' ? 'cancelar' : 'estornar',
    )
    await grid.value?.loadGrid()
    showSuccess('Processo realizado com sucesso.')
    if (action === 'reverse') abrirVenda(dados)
  } catch (error) {
    showError(normalizeError(error))
  } finally {
    setLoading(false)
  }
}
</script>

<template>
  <div class="grid-page flex h-full min-h-0 min-w-0 flex-col gap-4">
    <div class="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-surface-200">
      <div class="m-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex w-full max-w-5xl flex-wrap items-end gap-2">
          <Select
            v-model="status"
            :options="[...statusVenda]"
            optionLabel="label"
            optionValue="value"
            aria-label="Filtrar status"
            class="w-44"
            placeholder="Status"
            showClear
          />
          <FiltroData v-model="dates" :disabled="grid?.loading" />
          <InputText
            v-model="filter"
            class="w-[32rem] max-w-full"
            placeholder="Pesquisar número, cliente ou O.S...."
            aria-label="Pesquisar vendas"
            @keyup.enter="pesquisar"
          />
          <Button
            icon="pi pi-search"
            aria-label="Pesquisar"
            :disabled="grid?.loading || !dateInterval(dates)"
            @click="pesquisar"
          />
        </div>
        <Button v-if="canWrite('FATURAMENTO')" label="Novo" icon="pi pi-plus" @click="novo" />
      </div>
      <div class="mx-2 min-h-0 min-w-0 flex-1">
        <GridPage
          ref="grid"
          :fetch-page="carregarGrid"
          :data-key="config.dataKey"
          :columns="config.columns"
          :actions="config.actions"
          :is-action-visible="acaoVisivel"
          :row-class="() => 'cursor-pointer hover:bg-surface-100!'"
          table-min-width="53rem"
          @action="acaoGrid"
          @row-click="abrirVenda($event.data)"
        >
          <template #cell-ca_status="{ data }">
            <Tag
              :value="statusVenda.find(({ value }) => value === data.ca_status)?.label"
              :severity="statusVenda.find(({ value }) => value === data.ca_status)?.severity"
            />
          </template>
          <template #cell-nm_ordem="{ data }">
            {{ data.nm_ordem === null ? '' : String(data.nm_ordem).padStart(6, '0') }}
          </template>
          <template #cell-dt_inc="{ data }">{{ formatDateTime(data.dt_inc) }}</template>
          <template #cell-dt_faturamento="{ data }">{{
            data.dt_faturamento ? formatDateTime(data.dt_faturamento) : ''
          }}</template>
          <template #cell-vl_total="{ data }">{{ formatCurrencyOrdem(data.vl_total) }}</template>
        </GridPage>
      </div>
    </div>
  </div>
  <ManutVendaDialog
    v-model:visible="manutSaleVisible"
    :sale="selectSale"
    :read-only="somenteConsulta"
    @saved="grid?.loadGrid()"
  />
</template>
