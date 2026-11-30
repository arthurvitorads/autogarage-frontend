<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Select from 'primevue/select'
import type { IAdmVenda } from '@/interface/tables'
import { currentMonthDates, dateInterval } from '@/services/date-range.service'
import { statusVenda } from '@/services/faturamento.service'
import { formatarDataRelatorio, imprimirRelatorio } from '@/services/impressao.service'
import { formatCurrencyOrdem } from '@/services/ordem-servico.service'
import {
  getClientesRelatorioVenda,
  getRankingVenda,
  getRelatorioVenda,
} from '@/services/relatorio-vendas.service'
import { useAppToast } from '@/services/toast.service'
import { useUtilStore } from '@/stores/util.store'

const props = defineProps<{ visible: boolean; tipo: 'vendas' | 'ranking' }>()
const emit = defineEmits<{ 'update:visible': [visible: boolean] }>()
const utilStore = useUtilStore()
const { showError, showWarn } = useAppToast()
const periodo = ref<(Date | null)[] | null>(currentMonthDates())
const status = ref<IAdmVenda['ca_status'] | null>(null)
const cliente = ref<string | null>(null)
const vinculo = ref<'com' | 'sem' | null>(null)
const mostrarTotais = ref(false)
const tipoItem = ref<'PROD' | 'SERV' | null>(null)
const clientes = ref<Awaited<ReturnType<typeof getClientesRelatorioVenda>>['dados']>([])
const carregando = ref(false)
const imprimindo = ref(false)
const ranking = computed(() => props.tipo === 'ranking')
const titulo = computed(() =>
  ranking.value ? 'Ranking de quantidade de itens vendidos' : 'Relatório de Venda',
)
const vinculos = [
  { value: 'com', label: 'Com O.S.' },
  { value: 'sem', label: 'Sem O.S.' },
]
const tipos = [
  { value: 'PROD', label: 'Produto' },
  { value: 'SERV', label: 'Serviço' },
]

watch(
  () => props.visible,
  async (visible, _, onCleanup) => {
    if (!visible) return
    periodo.value = currentMonthDates()
    status.value = null
    cliente.value = null
    vinculo.value = null
    mostrarTotais.value = false
    tipoItem.value = null
    carregando.value = false
    if (ranking.value) return
    let ativo = true
    onCleanup(() => {
      ativo = false
    })
    carregando.value = true
    try {
      const { dados } = await getClientesRelatorioVenda()
      if (ativo) clientes.value = dados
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
  const temFiltro = ranking.value ? tipoItem.value : status.value || cliente.value || vinculo.value
  if (!intervalo && !temFiltro) {
    showWarn('Informe pelo menos um filtro.')
    return
  }
  const filtroPeriodo = intervalo
    ? datas.map((data) => data?.toLocaleDateString('pt-BR')).join(' a ')
    : ''
  const usuario = utilStore.user?.an_nome || utilStore.user?.an_email || 'Usuário não identificado'
  const incluirTotais = mostrarTotais.value
  imprimindo.value = true
  utilStore.setLoading(true)
  try {
    if (ranking.value) {
      const itens = await getRankingVenda({
        ...intervalo,
        ...(tipoItem.value ? { ca_tipo: tipoItem.value } : {}),
      })
      await imprimirRelatorio(
        titulo.value,
        [
          ['Posição', '10%', true],
          ['Código', '12%', true],
          ['Tipo', '15%'],
          ['Descrição', '46%'],
          ['Qtd. vendida', '17%', true],
        ],
        itens.map((item, indice) => [
          String(indice + 1),
          item.codigo === null ? '' : String(item.codigo),
          item.ca_tipo === 'PROD' ? 'Produto' : 'Serviço',
          item.an_descr,
          item.qt_quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 }),
        ]),
        [
          ['Período de faturamento', filtroPeriodo],
          ['Tipo', tipos.find(({ value }) => value === tipoItem.value)?.label ?? ''],
        ],
        usuario,
      )
    } else {
      const vendas = await getRelatorioVenda({
        ...intervalo,
        ...(status.value ? { ca_status: status.value } : {}),
        ...(cliente.value ? { cn_pessoa: cliente.value } : {}),
        ...(vinculo.value ? { bo_com_ordem: vinculo.value === 'com' } : {}),
      })
      await imprimirRelatorio(
        titulo.value,
        [
          ['Venda', '8%', true],
          ['Cliente', '25%'],
          ['Status', '12%'],
          ['O.S.', '9%', true],
          ['Total', '14%', true],
          ['Dt. inclusão', '16%', true],
          ['Dt. faturamento', '16%', true],
        ],
        vendas.map((venda) => [
          venda.cn_venda,
          venda.an_cliente,
          statusVenda.find(({ value }) => value === venda.ca_status)?.label ?? venda.ca_status,
          venda.bo_com_ordem && venda.nm_ordem !== null
            ? String(venda.nm_ordem).padStart(6, '0')
            : '',
          formatCurrencyOrdem(venda.vl_total),
          formatarDataRelatorio(venda.dt_inc),
          formatarDataRelatorio(venda.dt_faturamento),
        ]),
        [
          ['Período de inclusão', filtroPeriodo],
          ['Status', statusVenda.find(({ value }) => value === status.value)?.label ?? ''],
          [
            'Cliente',
            clientes.value.find(({ cn_pessoa }) => cn_pessoa === cliente.value)?.an_cliente ?? '',
          ],
          ['Vínculo', vinculos.find(({ value }) => value === vinculo.value)?.label ?? ''],
        ],
        usuario,
        incluirTotais
          ? formatCurrencyOrdem(
              vendas.reduce((total, venda) => total + Math.round(venda.vl_total * 100), 0) / 100,
            )
          : undefined,
      )
    }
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
    :header="titulo"
    modal
    :closable="!imprimindo"
    :closeOnEscape="!imprimindo"
    :style="{ width: '48rem', maxWidth: '95vw' }"
    @update:visible="emit('update:visible', $event)"
  >
    <form
      id="relatorio-venda-filtros"
      class="grid gap-4 pt-2 sm:grid-cols-2"
      @submit.prevent="imprimir"
    >
      <FloatLabel variant="on">
        <DatePicker
          inputId="relatorio-venda-periodo"
          v-model="periodo"
          selectionMode="range"
          dateFormat="dd/mm/yy"
          :manualInput="false"
          showIcon
          showClear
          fluid
        />
        <label for="relatorio-venda-periodo">{{
          ranking ? 'Período de faturamento' : 'Período de inclusão'
        }}</label>
      </FloatLabel>
      <FloatLabel v-if="ranking" variant="on">
        <Select
          inputId="relatorio-venda-tipo"
          v-model="tipoItem"
          :options="tipos"
          optionLabel="label"
          optionValue="value"
          showClear
          fluid
        />
        <label for="relatorio-venda-tipo">Tipo</label>
      </FloatLabel>
      <template v-else>
        <FloatLabel variant="on">
          <Select
            inputId="relatorio-venda-status"
            v-model="status"
            :options="[...statusVenda]"
            optionLabel="label"
            optionValue="value"
            showClear
            fluid
          />
          <label for="relatorio-venda-status">Status</label>
        </FloatLabel>
        <FloatLabel variant="on">
          <Select
            inputId="relatorio-venda-cliente"
            v-model="cliente"
            :options="clientes"
            optionLabel="an_cliente"
            optionValue="cn_pessoa"
            :loading="carregando"
            filter
            showClear
            fluid
          />
          <label for="relatorio-venda-cliente">Cliente</label>
        </FloatLabel>
        <FloatLabel variant="on">
          <Select
            inputId="relatorio-venda-vinculo"
            v-model="vinculo"
            :options="vinculos"
            optionLabel="label"
            optionValue="value"
            showClear
            fluid
          />
          <label for="relatorio-venda-vinculo">Vínculo com O.S.</label>
        </FloatLabel>
        <div class="flex items-center gap-2 sm:col-span-2">
          <Checkbox
            v-model="mostrarTotais"
            inputId="relatorio-venda-mostrar-totais"
            binary
            :disabled="imprimindo"
          />
          <label for="relatorio-venda-mostrar-totais">Mostrar totais</label>
        </div>
      </template>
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
        form="relatorio-venda-filtros"
        label="Imprimir"
        icon="pi pi-print"
        :loading="imprimindo"
        :disabled="carregando"
      />
    </template>
  </Dialog>
</template>
