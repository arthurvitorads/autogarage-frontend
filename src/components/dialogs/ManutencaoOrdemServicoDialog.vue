<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { storeToRefs } from 'pinia'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import GridPage from '@/components/pages/GridPage.vue'
import ItemOrdemServicoDialog from '@/components/dialogs/ItemOrdemServicoDialog.vue'
import config from '@/config/OrdemServicoDetalhePageConfig.json'
import { useConfirmacao } from '@/composables/useConfirmacao'
import type { IAdmOrdemServico, TItemOrdemServico } from '@/interface/tables'
import type { TServiceOrderItemType } from '@/interface/pages/OrdemServicoPage'
import {
  calcularTotalOrdem,
  formatCurrencyOrdem,
  getStatusOrdem,
  mascararPlaca,
  ordemEncerrada,
} from '@/services/ordem-servico.service'
import { useAppToast } from '@/services/toast.service'
import { useOrdemServicoStore } from '@/stores/ordem-servico.store'
import { useUtilStore } from '@/stores/util.store'

const props = defineProps<{ visible: boolean; order: Pick<IAdmOrdemServico, 'cn_ordem'> | null }>()
const emit = defineEmits<{ 'update:visible': [visible: boolean]; saved: [] }>()
const store = useOrdemServicoStore()
const { ordens } = storeToRefs(store)
const { canWrite, normalizeError, setLoading } = useUtilStore()
const { showError, showSuccess } = useAppToast()
const confirmar = useConfirmacao()
const tituloId = useId()
const carregando = ref(false)
const itemRemovendo = ref<TItemOrdemServico['cn_item'] | null>(null)
const itemVisible = ref(false)
const itemSelecionado = ref<TItemOrdemServico | null>(null)
const tipo = ref<TServiceOrderItemType>('PRODUTO')
const order = computed(() =>
  ordens.value.find((item) => String(item.cn_ordem) === String(props.order?.cn_ordem)),
)
const podeEditar = computed(
  () => !!order.value && !ordemEncerrada(order.value) && canWrite('ORDEM_SERVICO'),
)

watch(
  () => props.visible,
  async (visible) => {
    if (!visible || !props.order) return
    carregando.value = true
    setLoading(true)
    try {
      await store.loadOrder(props.order.cn_ordem)
    } catch (error) {
      showError(normalizeError(error))
    } finally {
      carregando.value = false
      setLoading(false)
    }
  },
)

function abrirItem(item?: TItemOrdemServico) {
  if (!podeEditar.value || carregando.value || itemRemovendo.value !== null) return
  itemSelecionado.value = item ?? null
  tipo.value = item?.ca_tipo ?? 'PRODUTO'
  itemVisible.value = true
}

async function acaoItem({ action, data }: { action: string; data: TItemOrdemServico }) {
  if (action === 'edit') abrirItem(data)
  else if (
    action === 'remove' &&
    order.value &&
    podeEditar.value &&
    !carregando.value &&
    itemRemovendo.value === null &&
    (await confirmar())
  ) {
    itemRemovendo.value = data.cn_item
    try {
      await store.removeItem(order.value.cn_ordem, data.cn_item)
      emit('saved')
      showSuccess('Processo realizado com sucesso.')
    } catch (error) {
      showError(normalizeError(error))
    } finally {
      itemRemovendo.value = null
    }
  }
}
</script>

<template>
  <Dialog
    :visible="visible"
    :aria-labelledby="tituloId"
    modal
    contentClass="flex min-h-0 flex-1 flex-col gap-4"
    :style="{ width: '76rem', maxWidth: '95vw', height: 'min(45rem, 92dvh)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <template #header>
      <div class="mr-2 flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
        <span :id="tituloId" class="p-dialog-title">Manutenção da O.S.</span>
        <slot
          v-if="order"
          name="acoes"
          :order="order"
          :busy="carregando || itemRemovendo !== null"
        />
      </div>
    </template>
    <template v-if="order">
      <div
        class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-200 p-3"
      >
        <div>
          <p class="font-semibold">
            O.S. #{{ String(order.nm_numero).padStart(6, '0') }} · {{ order.an_cliente }}
          </p>
          <p class="text-sm text-surface-600">
            {{ mascararPlaca(order.an_placa) }} · {{ getStatusOrdem(order.ca_status).label }}
          </p>
        </div>
        <div class="text-right">
          <p class="text-sm text-surface-600">Total da O.S.</p>
          <p class="font-semibold">{{ formatCurrencyOrdem(calcularTotalOrdem(order.itens)) }}</p>
        </div>
        <Button
          v-if="podeEditar"
          label="Adicionar"
          icon="pi pi-plus"
          :disabled="carregando || itemRemovendo !== null"
          @click="abrirItem()"
        />
      </div>
      <GridPage
        class="min-h-0 flex-1"
        :items="order.itens"
        :data-key="config.dataKey"
        :columns="config.columns"
        :actions="podeEditar ? config.actions : []"
        :is-action-disabled="() => carregando || itemRemovendo !== null"
        :is-action-loading="(item) => item.cn_item === itemRemovendo"
        :action-header="config.actionHeader"
        :loading="carregando"
        table-min-width="39rem"
        scroll-height="flex"
        row-group-mode="subheader"
        group-rows-by="ca_tipo"
        sort-field="ca_tipo"
        :sort-order="1"
        @action="acaoItem"
      >
        <template #groupheader="{ data }">
          <span class="font-semibold text-primary-600">{{
            data.ca_tipo === 'PRODUTO' ? 'Produtos' : 'Serviços'
          }}</span>
        </template>
        <template #cell-codigo="{ data }">
          {{ data.ca_tipo === 'PRODUTO' ? data.cn_produto : data.cn_servico }}
        </template>
        <template #cell-qt_quantidade="{ data }">{{
          data.qt_quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
        }}</template>
        <template #cell-vl_unitario="{ data }">{{
          formatCurrencyOrdem(data.vl_unitario)
        }}</template>
        <template #cell-vl_total="{ data }">{{ formatCurrencyOrdem(data.vl_total) }}</template>
      </GridPage>
    </template>
    <template #footer>
      <Button label="Fechar" severity="secondary" @click="emit('update:visible', false)" />
    </template>
  </Dialog>
  <ItemOrdemServicoDialog
    v-if="order"
    v-model:visible="itemVisible"
    :order-code="order.cn_ordem"
    :item-type="tipo"
    :item="itemSelecionado"
    @saved="emit('saved')"
  />
</template>
