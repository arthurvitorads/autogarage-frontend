<script setup lang="ts">
import type { TItemOrdemServico } from '@/interface/tables'
import type { IServiceOrderItemDialogProps } from '@/interface/pages/OrdemServicoPage'
import CampoValor from '@/components/field/CampoValor.vue'
import EstoqueAtual from '@/components/field/EstoqueAtual.vue'
import FloatLabel from 'primevue/floatlabel'
import { ServiceOrderItemModel } from '@/models/service-order-item.model'
import type { IFormPageRef } from '@/interface/util'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'

import Fieldset from 'primevue/fieldset'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'

import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FormPage from '@/components/pages/FormPage.vue'
import config from '@/config/OrdemServicoPageConfig.json'
import FieldForm from '@/components/field/FieldForm.vue'

import type {
  IFormItemOrdemServico,
  TManutItemOrdemServico,
  TServiceOrderCode,
} from '@/interface/pages/OrdemServicoPage'
import type { TGenericData } from '@/interface/util'

import {
  calcularTotalItemOrdem as calculateItemTotal,
  formatCurrencyOrdem as formatOrderCurrency,
  isPrecoOrdemValido as isValidOrderPrice,
} from '@/services/ordem-servico.service'
import { isQuantidadeValida as isValidQuantity } from '@/services/estoque.service'
import { useAppToast } from '@/services/toast.service'
import { useUtilStore } from '@/stores/util.store'
import { getCatalogItemOptions } from '@/services/catalogo.service'
import { useOrdemServicoStore as useServiceOrderStore } from '@/stores/ordem-servico.store'

const props = defineProps<IServiceOrderItemDialogProps>()

const emit = defineEmits<{
  'update:visible': [visible: boolean]
  saved: []
}>()

const catalog = ref<Awaited<ReturnType<typeof getCatalogItemOptions>>['dados'] | null>(null)
const loadingOptions = ref(false)
const ordemStore = useServiceOrderStore()
const { saveItem } = ordemStore
const { normalizeError, setLoading } = useUtilStore()
const { loading } = storeToRefs(useUtilStore())
const { showSuccess, showError, showWarn } = useAppToast()
const formErrors = ref<TGenericData>({})
const formKey = ref(0)
const formRef = ref<IFormPageRef | null>(null)
const referenciaProduto = ref('')
const itemTypes = [
  { label: 'Produto', value: 'PRODUTO' },
  { label: 'Serviço', value: 'SERVICO' },
]

const formData = reactive<IFormItemOrdemServico>(
  ServiceOrderItemModel.createForm(props.itemType ?? 'PRODUTO'),
)
const options = computed(
  () => (formData.ca_tipo === 'PRODUTO' ? catalog.value?.produtos : catalog.value?.servicos) ?? [],
)
const referenceField = computed(() =>
  formData.ca_tipo === 'PRODUTO' ? 'cn_produto' : 'cn_servico',
)
const selectedReference = computed(() =>
  options.value.find((item) => item[referenceField.value] === formData[referenceField.value]),
)
const produtoNaOrdem = computed(() => {
  if (props.item || formData.ca_tipo !== 'PRODUTO' || formData.cn_produto === null) return
  return ordemStore.ordens
    .find((ordem) => String(ordem.cn_ordem) === String(props.orderCode))
    ?.itens.find((item) => item.ca_tipo === 'PRODUTO' && item.cn_produto === formData.cn_produto)
})
const totalItem = computed(() => {
  if (formData.qt_quantidade === null || formData.vl_unitario === null) return null

  try {
    return calculateItemTotal(formData.qt_quantidade, formData.vl_unitario)
  } catch {
    return null
  }
})

function changeType() {
  referenciaProduto.value = ''
  formData.cn_produto = null
  formData.cn_servico = null
  formData.vl_unitario = 0
  formErrors.value = {}
}

function focarReferenciaProduto() {
  const input = document.querySelector<HTMLInputElement>(
    '#ItemOrdemServicoDialog-referencia-produto',
  )
  input?.focus()
  input?.select()
}

function selecionarProdutoPorReferencia() {
  const codigo = referenciaProduto.value.trim().toUpperCase()
  if (!codigo || loading.value || loadingOptions.value) return

  const produtos = catalog.value?.produtos ?? []
  const produto = produtos.find((item) => item.an_referencia?.trim().toUpperCase() === codigo)
  if (produto?.cn_produto === undefined) {
    showWarn('Registro não localizado')
    focarReferenciaProduto()
    return
  }

  formData.cn_produto = produto.cn_produto
  loadPrice()
}

function alterarReferenciaProduto(codigo: string) {
  referenciaProduto.value = codigo
  if (codigo.trim()) return

  Object.assign(formData, ServiceOrderItemModel.createForm('PRODUTO'))
  formErrors.value = {}
}

function preencherReferenciaProduto() {
  const produto = selectedReference.value
  referenciaProduto.value = produto?.an_referencia?.trim() ?? ''
}

function loadPrice() {
  if (formData.ca_tipo === 'PRODUTO') preencherReferenciaProduto()
  formData.vl_unitario = produtoNaOrdem.value?.vl_unitario ?? selectedReference.value?.vl_preco ?? 0
  delete formErrors.value[referenceField.value]
  delete formErrors.value.vl_unitario
}

function validateForm(values: IFormItemOrdemServico) {
  const errors: TGenericData = {}

  if (!selectedReference.value)
    errors[referenceField.value] = 'Selecione um produto ou serviço ativo.'

  if (!isValidQuantity(values.qt_quantidade) || values.qt_quantidade === 0)
    errors.qt_quantidade = 'Informe uma quantidade maior que zero, com até três casas decimais.'

  if (!isValidOrderPrice(values.vl_unitario))
    errors.vl_unitario = 'Informe um preço válido, com até duas casas decimais.'

  if (
    !errors.qt_quantidade &&
    !errors.vl_unitario &&
    values.qt_quantidade !== null &&
    values.vl_unitario !== null
  ) {
    try {
      calculateItemTotal(values.qt_quantidade, values.vl_unitario)
    } catch (error) {
      errors.vl_unitario = normalizeError(error)
    }
  }

  return errors
}

async function onSubmit(values: IFormItemOrdemServico) {
  if (loading.value) return

  setLoading(true)

  try {
    const reference = values.ca_tipo === 'PRODUTO' ? values.cn_produto : values.cn_servico
    if (reference === null || values.qt_quantidade === null || values.vl_unitario === null) return

    const dadosBase = {
      cn_ordem: props.orderCode,
      ...(props.item ? { cn_item: props.item.cn_item } : {}),
      qt_quantidade: values.qt_quantidade,
      vl_unitario: values.vl_unitario,
    }
    const data: TManutItemOrdemServico =
      values.ca_tipo === 'PRODUTO'
        ? {
            ...dadosBase,
            ca_tipo: 'PRODUTO',
            cn_produto: reference,
          }
        : {
            ...dadosBase,
            ca_tipo: 'SERVICO',
            cn_servico: reference,
          }

    await saveItem(data)
    emit('saved')
    showSuccess('Processo realizado com sucesso.')
    if (!props.item && values.ca_tipo === 'PRODUTO') {
      Object.assign(formData, ServiceOrderItemModel.createForm('PRODUTO'))
      referenciaProduto.value = ''
      formErrors.value = {}
      formKey.value++
    } else {
      emit('update:visible', false)
    }
  } catch (error) {
    showError(normalizeError(error))
  } finally {
    setLoading(false)
    await nextTick()
    if (props.visible && !props.item && formData.ca_tipo === 'PRODUTO') focarReferenciaProduto()
  }
}

watch(
  [() => props.visible, () => props.item],
  async ([visible]) => {
    if (!visible) return

    const item = props.item
    referenciaProduto.value = ''

    Object.assign(formData, ServiceOrderItemModel.createForm(props.itemType ?? 'PRODUTO'))
    if (item) {
      formData.ca_tipo = item.ca_tipo
      formData.cn_produto = item.ca_tipo === 'PRODUTO' ? item.cn_produto : null
      formData.cn_servico = item.ca_tipo === 'SERVICO' ? item.cn_servico : null
      formData.qt_quantidade = item.qt_quantidade
      formData.vl_unitario = item.vl_unitario
    }
    formErrors.value = {}
    formKey.value++

    catalog.value = null
    loadingOptions.value = true
    try {
      const { dados } = await getCatalogItemOptions()
      catalog.value = dados
      if (formData.ca_tipo === 'PRODUTO' && formData.cn_produto !== null)
        preencherReferenciaProduto()
    } catch (error) {
      showError(normalizeError(error))
    } finally {
      loadingOptions.value = false
      await nextTick()
      if (props.visible && !props.item && formData.ca_tipo === 'PRODUTO') focarReferenciaProduto()
    }
  },
  { immediate: true },
)
</script>

<template>
  <Dialog
    :visible="visible"
    @update:visible="emit('update:visible', $event)"
    :header="item ? 'Editar item da ordem' : 'Adicionar produto ou serviço'"
    modal
    :style="{ width: '64rem', maxWidth: '95vw', maxHeight: '90vh' }"
  >
    <FormPage
      ref="formRef"
      :key="formKey"
      novalidate
      v-model:errors="formErrors"
      :initialValues="formData"
      :modelValues="formData"
      :fields="config.itemFields"
      :validate="validateForm"
      @submit="onSubmit"
    >
      <Fieldset legend="Dados do item">
        <div class="grid grid-cols-12 gap-x-4">
          <FieldForm class="m-[4px] col-span-12 sm:col-span-9" name="ca_tipo" label="Tipo">
            <SelectButton
              v-model="formData.ca_tipo"
              :options="itemTypes"
              optionLabel="label"
              optionValue="value"
              :allowEmpty="false"
              @change="changeType"
            />
          </FieldForm>
          <div
            v-if="formData.ca_tipo === 'PRODUTO'"
            class="m-[4px] col-span-12 text-sm sm:col-span-3 sm:self-center"
          >
            <EstoqueAtual
              :quantity="selectedReference?.qt_estoque ?? 0"
              :minimum="selectedReference?.qt_estoque_min ?? 0"
              show-label
            />
          </div>
          <div v-if="formData.ca_tipo === 'PRODUTO'" class="m-[4px] col-span-12 sm:col-span-3">
            <FloatLabel variant="on">
              <InputText
                id="ItemOrdemServicoDialog-referencia-produto"
                :modelValue="referenciaProduto"
                autocomplete="off"
                :disabled="loading || loadingOptions"
                fluid
                @update:modelValue="alterarReferenciaProduto($event ?? '')"
                @keydown.enter.prevent.stop="selecionarProdutoPorReferencia"
              />
              <label for="ItemOrdemServicoDialog-referencia-produto">Referência</label>
            </FloatLabel>
          </div>
          <FieldForm
            class="m-[4px] col-span-12"
            :class="formData.ca_tipo === 'PRODUTO' ? 'sm:col-span-6' : 'sm:col-span-9'"
            :name="referenceField"
            v-slot="{ invalid, field }"
          >
            <FloatLabel variant="on">
              <Select
                :inputId="'ItemOrdemServicoDialog-' + referenceField"
                v-model="formData[referenceField]"
                :name="field"
                :options="options"
                optionLabel="an_nome"
                :optionValue="referenceField"
                :invalid="invalid"
                filter
                fluid
                @change="loadPrice"
              />
              <label :for="'ItemOrdemServicoDialog-' + referenceField">{{
                formData.ca_tipo === 'PRODUTO' ? 'Produto' : 'Serviço'
              }}</label>
            </FloatLabel>
          </FieldForm>
          <FieldForm class="m-[4px] col-span-12 sm:col-span-3" name="ca_unidade">
            <FloatLabel variant="on">
              <InputText
                id="ItemOrdemServicoDialog-ca_unidade"
                maxlength="10"
                :modelValue="selectedReference?.ca_unidade ?? ''"
                readonly
                fluid
              />
              <label for="ItemOrdemServicoDialog-ca_unidade">Unidade</label>
            </FloatLabel>
          </FieldForm>
          <FieldForm
            class="m-[4px] col-span-12 sm:col-span-4"
            name="qt_quantidade"
            v-slot="{ invalid, field }"
          >
            <FloatLabel variant="on">
              <InputNumber
                inputId="ItemOrdemServicoDialog-qt_quantidade"
                v-model="formData.qt_quantidade"
                :name="field"
                :invalid="invalid"
                :min="0"
                :max="999999999.999"
                :maxFractionDigits="3"
                locale="pt-BR"
                fluid
              />
              <label for="ItemOrdemServicoDialog-qt_quantidade">Quantidade</label>
            </FloatLabel>
          </FieldForm>
          <FieldForm
            class="m-[4px] col-span-12 sm:col-span-4"
            name="vl_unitario"
            v-slot="{ invalid, field }"
          >
            <FloatLabel variant="on">
              <CampoValor
                id="ItemOrdemServicoDialog-vl_unitario"
                v-model="formData.vl_unitario"
                :readonly="!!produtoNaOrdem"
                :name="field"
                :invalid="invalid"
                fluid
              />
              <label for="ItemOrdemServicoDialog-vl_unitario">Preço unitário</label>
            </FloatLabel>
          </FieldForm>
          <FieldForm class="m-[4px] col-span-12 sm:col-span-4" name="vl_total">
            <FloatLabel variant="on">
              <InputText
                id="ItemOrdemServicoDialog-vl_total"
                maxlength="4000"
                :modelValue="totalItem === null ? '' : formatOrderCurrency(totalItem)"
                readonly
                fluid
              />
              <label for="ItemOrdemServicoDialog-vl_total">Total do item</label>
            </FloatLabel>
          </FieldForm>
        </div>
      </Fieldset>
    </FormPage>
    <template #footer>
      <div class="flex w-full justify-end gap-2 border-t border-surface-200 pt-4">
        <Button
          type="button"
          label="Cancelar"
          severity="secondary"
          @click="emit('update:visible', false)"
        />
        <Button
          type="button"
          label="Gravar"
          :disabled="loading || loadingOptions || !catalog"
          :loading="loading || loadingOptions"
          @click="formRef?.submit()"
        />
      </div>
    </template>
  </Dialog>
</template>
