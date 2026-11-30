<script setup lang="ts">
import { usePageLoad } from '@/composables/usePageLoad'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import Menu from 'primevue/menu'
import RelatorioOsDialog from '@/components/dialogs/RelatorioOsDialog.vue'
import RelatorioVendasDialog from '@/components/dialogs/RelatorioVendasDialog.vue'
import SelectButton from 'primevue/selectbutton'
import { getResumoVendas } from '@/services/faturamento.service'
import { formatCurrencyOrdem } from '@/services/ordem-servico.service'
import FiltroData from '@/components/field/FiltroData.vue'
import { currentMonthDates, dateInterval } from '@/services/date-range.service'
import { getOrdersPage } from '@/services/ordem-api.service'
import { useAppToast } from '@/services/toast.service'
import { useUtilStore } from '@/stores/util.store'

const dates = ref<(Date | null)[]>(currentMonthDates())
const selectedDates = computed(() => dateInterval(dates.value))
const orderCounts = ref<number[]>([])
const loading = ref(false)
const { normalizeError, canRead } = useUtilStore()
const router = useRouter()
const showIndicators = computed(() => canRead('GERAL') && canRead('ORDEM_SERVICO'))
const showSales = computed(() => canRead('GERAL') && canRead('FATURAMENTO'))
const resumoVendas = ref<Awaited<ReturnType<typeof getResumoVendas>>['dados']>()
const filtroGrafico = ref<'total' | 'produtos' | 'servicos'>('total')
const filtrosGrafico = [
  { label: 'Tudo', value: 'total' },
  { label: 'Produtos', value: 'produtos' },
  { label: 'Serviços', value: 'servicos' },
]
const meses = computed(() =>
  (resumoVendas.value?.meses ?? []).map((mes) => ({
    chave: mes.mes,
    rotulo: mes.mes.slice(5) + '/' + mes.mes.slice(2, 4),
    valor: mes[filtroGrafico.value],
  })),
)
const maiorValor = computed(() => Math.max(1, ...meses.value.map(({ valor }) => valor)))
const vendas = [
  { status: 'ABERTA', titulo: 'Vendas abertas', icone: 'pi-shopping-cart', cor: 'blue' },
  { status: 'FATURADA', titulo: 'Vendas faturadas', icone: 'pi-check-circle', cor: 'green' },
  { status: 'CANCELADA', titulo: 'Vendas canceladas', icone: 'pi-ban', cor: 'red' },
] as const
const { showError } = useAppToast()

const indicadores = [
  {
    status: 'ABERTO',
    titulo: 'O.S. abertas',
    legenda: 'Aguardando início',
    icone: 'pi-folder-open',
    cor: 'blue',
  },
  {
    status: 'EM_ANDAMENTO',
    titulo: 'O.S. em andamento',
    legenda: 'Serviços em execução',
    icone: 'pi-wrench',
    cor: 'purple',
  },
  {
    status: 'FINALIZADO',
    titulo: 'O.S. finalizadas',
    legenda: 'Serviços concluídos',
    icone: 'pi-check-circle',
    cor: 'green',
  },
  {
    status: 'CANCELADO',
    titulo: 'O.S. canceladas',
    legenda: 'Ordens canceladas',
    icone: 'pi-ban',
    cor: 'slate',
  },
]

let consulta = 0

async function loadIndicators() {
  const atual = ++consulta
  const range = selectedDates.value
  orderCounts.value = []
  loading.value = Boolean(range && (showIndicators.value || showSales.value))
  if (!range || !loading.value) return
  const [ordens, vendas] = await Promise.allSettled([
    showIndicators.value
      ? Promise.all(
          indicadores.map(async ({ status }) => {
            const { pagination } = await getOrdersPage(1, 1, '', { ...range, status })
            return pagination.total
          }),
        )
      : Promise.resolve([]),
    showSales.value ? getResumoVendas(range) : Promise.resolve(undefined),
  ])
  if (atual !== consulta) return
  loading.value = false
  if (ordens.status === 'fulfilled') orderCounts.value = ordens.value
  if (vendas.status === 'fulfilled') resumoVendas.value = vendas.value?.dados
  const falha = [ordens, vendas].find((resultado) => resultado.status === 'rejected')
  if (falha) showError(normalizeError(falha.reason))
}

const atalhos = [
  {
    titulo: 'Painel de O.S.',
    icone: 'pi-th-large',
    rota: 'ordem-servico-painel',
  },
  {
    titulo: 'Vendas',
    icone: 'pi-shopping-cart',
    rota: 'faturamento-vendas',
  },
]
const visibleShortcuts = computed(() =>
  atalhos.filter((shortcut) => {
    const module = router.resolve({ name: shortcut.rota }).meta.module
    return module && canRead(module)
  }),
)
const showReports = computed(() => canRead('RELATORIOS'))
const reportMenu = useTemplateRef('reportMenu')
const relatorioOsVisible = ref(false)
const relatorioVendasVisible = ref(false)
const tipoRelatorioVenda = ref<'vendas' | 'ranking'>('vendas')

function abrirRelatorioVenda(tipo: 'vendas' | 'ranking') {
  tipoRelatorioVenda.value = tipo
  relatorioVendasVisible.value = true
}

const relatorios = [
  {
    label: 'Relatório de O.S',
    icon: 'pi pi-file',
    command: () => (relatorioOsVisible.value = true),
  },
  { label: 'Relatório de Venda', icon: 'pi pi-file', command: () => abrirRelatorioVenda('vendas') },
  {
    label: 'Ranking de itens vendidos',
    icon: 'pi pi-chart-bar',
    command: () => abrirRelatorioVenda('ranking'),
  },
]

watch([selectedDates, showIndicators, showSales], loadIndicators)
usePageLoad(loadIndicators)
</script>

<template>
  <div class="dashboard">
    <FiltroData v-if="showIndicators || showSales" v-model="dates" />
    <section v-if="showIndicators" aria-label="Indicadores de ordens de serviço">
      <div class="indicators" :aria-busy="loading">
        <RouterLink
          v-for="(indicador, index) in indicadores"
          :key="indicador.status"
          :to="{
            name: 'ordem-servico-painel',
            state: { ...selectedDates, status: indicador.status },
          }"
          class="indicator"
          :class="indicador.cor"
        >
          <div class="indicator-heading">
            <h3>{{ indicador.titulo }}</h3>
            <span class="indicator-icon">
              <i class="pi" :class="indicador.icone" aria-hidden="true"></i>
            </span>
          </div>
          <strong class="indicator-value">{{ orderCounts[index] }}</strong>
          <p>{{ indicador.legenda }}</p>
        </RouterLink>
      </div>
    </section>
    <div
      v-if="showSales || (canRead('GERAL') && (visibleShortcuts.length || showReports))"
      :class="{ 'sales-overview': showSales }"
    >
      <div class="sales-left">
        <section v-if="showSales" aria-label="Indicadores de vendas">
          <div class="indicators sales-indicators" :aria-busy="loading">
            <RouterLink
              v-for="venda in vendas"
              :key="venda.status"
              :to="{
                name: 'faturamento-vendas',
                query: { ...selectedDates, status: venda.status },
              }"
              class="indicator"
              :class="venda.cor"
            >
              <div class="indicator-heading">
                <h3>{{ venda.titulo }}</h3>
                <span class="indicator-icon">
                  <i class="pi" :class="venda.icone" aria-hidden="true"></i>
                </span>
              </div>
              <strong class="indicator-value">
                {{
                  selectedDates && !loading
                    ? (resumoVendas?.contagens[venda.status] ?? (resumoVendas ? 0 : null))
                    : null
                }}
              </strong>
            </RouterLink>
          </div>
        </section>
        <fieldset
          v-if="canRead('GERAL') && (visibleShortcuts.length || showReports)"
          class="shortcuts-fieldset"
        >
          <legend>Atalhos</legend>
          <nav class="shortcuts" aria-label="Atalhos">
            <RouterLink
              v-for="atalho in visibleShortcuts"
              :key="atalho.rota"
              :to="{ name: atalho.rota }"
              class="shortcut"
            >
              <span class="shortcut-icon">
                <i class="pi" :class="atalho.icone" aria-hidden="true"></i>
              </span>
              <span>{{ atalho.titulo }}</span>
            </RouterLink>
            <button
              v-if="showReports"
              type="button"
              class="shortcut"
              aria-haspopup="menu"
              aria-controls="home-report-menu"
              @click="reportMenu?.toggle($event)"
            >
              <span class="shortcut-icon"><i class="pi pi-chart-bar" aria-hidden="true"></i></span>
              <span>Relatórios</span>
              <i class="pi pi-angle-down shortcut-arrow" aria-hidden="true"></i>
            </button>
            <Menu
              v-if="showReports"
              id="home-report-menu"
              ref="reportMenu"
              :model="relatorios"
              popup
            />
          </nav>
        </fieldset>
      </div>
      <section
        v-if="showSales"
        class="shortcuts-container sales-chart"
        aria-labelledby="faturamento-titulo"
      >
        <div class="section-heading">
          <div>
            <h2 id="faturamento-titulo">Faturamento mensal</h2>
            <p>Valor total em vendas faturadas nos últimos 12 meses</p>
          </div>
          <SelectButton
            v-model="filtroGrafico"
            :options="filtrosGrafico"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            size="small"
            aria-label="Tipo de faturamento"
          />
        </div>
        <div v-if="meses.length" class="chart-scroll">
          <ul class="chart" aria-label="Valor por mês">
            <li v-for="mes in meses" :key="mes.chave">
              <div class="bar-space" :class="{ 'empty-month': !mes.valor }">
                <div
                  v-if="mes.valor"
                  class="bar"
                  :style="{ height: (100 * mes.valor) / maiorValor + '%' }"
                >
                  <span>{{ formatCurrencyOrdem(mes.valor) }}</span>
                </div>
              </div>
              <span>{{ mes.rotulo }}</span>
            </li>
          </ul>
        </div>
        <p v-else-if="loading">Carregando faturamento…</p>
      </section>
    </div>
    <p
      v-if="
        !canRead('GERAL') ||
        (!showIndicators && !showSales && !visibleShortcuts.length && !showReports)
      "
    >
      Selecione um módulo disponível no menu ou solicite acesso à Administração.
    </p>
    <template v-if="showReports && canRead('GERAL')">
      <RelatorioOsDialog v-model:visible="relatorioOsVisible" />
      <RelatorioVendasDialog v-model:visible="relatorioVendasVisible" :tipo="tipoRelatorioVenda" />
    </template>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}
h2 {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 600;
  color: var(--p-text-color);
}
p {
  margin: 6px 0 0;
  color: var(--p-text-muted-color);
  line-height: 1.5;
}
.total {
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--p-surface-100);
  color: var(--p-text-muted-color);
  font-weight: 600;
}
.indicators {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.sales-overview {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 16px;
}
.sales-left {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 16px;
}
.sales-chart {
  min-width: 0;
  padding: 16px;
}
.sales-chart .section-heading {
  margin-bottom: 12px;
}
.sales-indicators .indicator {
  padding: 12px;
}
.sales-indicators .indicator-value {
  margin-top: 8px;
  font-size: 1.9rem;
}
.sales-indicators .indicator-icon {
  width: 30px;
  height: 30px;
  font-size: 1rem;
}
.sales-indicators {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.chart-scroll {
  overflow-x: auto;
}
.chart {
  margin: 0;
  padding: 0;
  list-style: none;
  min-width: 34rem;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}
.chart li {
  display: grid;
  text-align: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
}
.bar-space {
  height: 124px;
  padding-top: 24px;
  display: flex;
  align-items: end;
  justify-content: center;
  border-bottom: 1px solid var(--p-surface-200);
}
.empty-month {
  border-bottom-color: transparent;
}
.bar {
  position: relative;
  width: 60%;
  border-radius: 4px 4px 0 0;
  background: var(--p-primary-500);
}
.bar span {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  color: var(--p-text-color);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}
.indicator {
  text-decoration: none;
  color: inherit;
  border: 1px solid var(--p-surface-200);
  border-top: 3px solid var(--accent);
  border-radius: 12px;
  padding: 20px;
  background: var(--p-content-background);
}
.indicator-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.indicator-heading h3 {
  color: var(--p-text-muted-color);
}
.indicator-icon,
.shortcut-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  flex-shrink: 0;
}
.indicator-icon {
  background: var(--tint);
  color: var(--accent);
  font-size: 1.2rem;
}
.indicator-value {
  display: block;
  margin-top: 14px;
  font-size: 2.6rem;
  line-height: 1.2;
  min-height: 1.2em;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.indicator p,
.summary-note,
.shortcut p {
  font-size: 0.9rem;
}
.blue {
  --accent: #2563eb;
  --tint: #eff6ff;
}
.purple {
  --accent: #a855f7;
  --tint: #faf5ff;
}
.green {
  --accent: #15803d;
  --tint: #f0fdf4;
}
.red {
  --accent: #dc2626;
  --tint: #fef2f2;
}
.slate {
  --accent: #64748b;
  --tint: #f1f5f9;
}
.summary-note {
  margin-top: 12px;
}
.empty-state {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  margin-top: 20px;
  border: 1px dashed var(--p-surface-300);
  border-radius: 12px;
}
.empty-state > i {
  font-size: 1.8rem;
  color: var(--p-text-muted-color);
}
.create-link {
  display: inline-flex;
  gap: 10px;
  align-items: center;
  margin-left: auto;
  color: var(--p-primary-700);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
.shortcuts-container {
  border: 1px solid var(--p-surface-200);
  border-radius: 12px;
  padding: 24px;
  background: var(--p-content-background);
}
.shortcuts-fieldset {
  flex: 1;
  display: flex;
  min-width: 0;
  margin: 0;
  padding: 12px;
  border: 1px solid var(--p-surface-200);
  border-radius: 12px;
  background: var(--p-content-background);
}
.shortcuts-fieldset legend {
  margin-left: 4px;
  padding-inline: 8px;
  color: var(--p-text-color);
  font-weight: 600;
}
.shortcuts {
  flex: 1;
  display: grid;
  align-content: center;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.shortcut {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid var(--p-surface-200);
  border-radius: 10px;
  text-decoration: none;
  color: var(--p-text-color);
  transition:
    background 0.15s,
    border-color 0.15s;
}
button.shortcut {
  background: var(--p-content-background);
  cursor: pointer;
  text-align: left;
}
.shortcut:focus-visible,
.shortcut:hover {
  background: var(--p-primary-50);
  border-color: var(--p-primary-300);
}
.shortcut-icon {
  width: 32px;
  height: 32px;
  color: var(--p-primary-700);
  background: var(--p-primary-50);
  font-size: 1.2rem;
}
.shortcut-arrow {
  margin-left: auto;
  color: var(--p-text-muted-color);
}
a:focus-visible {
  outline: 2px solid var(--p-primary-500);
  outline-offset: 4px;
}
@media (max-width: 1200px) {
  .indicators {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 1050px) {
  .sales-overview {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 768px) {
  .indicators {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sales-indicators {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .empty-state {
    flex-wrap: wrap;
  }
  .create-link {
    margin-left: 0;
  }
  .shortcuts-container {
    padding: 18px;
  }
}
@media (max-width: 480px) {
  .indicators,
  .shortcuts {
    grid-template-columns: 1fr;
  }
}
</style>
