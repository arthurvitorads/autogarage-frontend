<script setup lang="ts">
import FloatLabel from 'primevue/floatlabel'
import type { IDialogProps } from '@/interface/dialog'
import type { IFormPageRef, TGenericData } from '@/interface/util'
import type { ICadUnidade, IFormUnidade } from '@/interface/pages/Unidade'
import { reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import Dialog from 'primevue/dialog'
import DataTable from 'primevue/datatable'
import GridEmptyMessage from '@/components/pages/GridEmptyMessage.vue'
import Column from 'primevue/column'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Checkbox from 'primevue/checkbox'

import FormPage from '@/components/pages/FormPage.vue'
import config from '@/config/UnidadeDialogConfig.json'
import FieldForm from '@/components/field/FieldForm.vue'
import { useCatalogoStore as useCatalogStore } from '@/stores/catalogo.store'
import { useUtilStore } from '@/stores/util.store'
import { useAppToast } from '@/services/toast.service'
import { useConfirmacao } from '@/composables/useConfirmacao'

const props = defineProps<IDialogProps>()
const emit = defineEmits<{
  'update:visible': [visible: boolean]
  saved: [unit: ICadUnidade]
}>()

const catalogStore = useCatalogStore()
const { units: records } = storeToRefs(catalogStore)
const selectedUnit = ref<ICadUnidade | null>(null)
const loadingGrid = ref(false)
const utilStore = useUtilStore()
const { loading } = storeToRefs(utilStore)
const { normalizeError, setLoading, canWrite } = utilStore
const { showSuccess, showError } = useAppToast()
const confirmar = useConfirmacao()
const formErrors = ref<TGenericData>({})
const formKey = ref(0)
const formRef = ref<IFormPageRef | null>(null)
function formDataDefault(): IFormUnidade {
  return {
    an_descr: '',
    ca_sigla: '',
    bo_padrao: false,
  }
}

const formData = reactive<IFormUnidade>(formDataDefault())

function handleUnidade(unit: ICadUnidade | null) {
  selectedUnit.value = unit
  Object.assign(
    formData,
    unit
      ? { an_descr: unit.an_descr, ca_sigla: unit.ca_sigla, bo_padrao: unit.bo_padrao }
      : formDataDefault(),
  )
  formErrors.value = {}
  formKey.value++
}

function clearCode() {
  if (loading.value || loadingGrid.value) return
  handleUnidade(null)
}

async function onSubmit(values: IFormUnidade) {
  if (loading.value || !(await confirmar())) return

  const description = values.an_descr.trim()
  const abbreviation = values.ca_sigla.trim().toUpperCase()

  setLoading(true)
  try {
    const saved = await catalogStore.saveUnit({
      cn_unidade: selectedUnit.value?.cn_unidade,
      an_descr: description,
      ca_sigla: abbreviation,
      bo_padrao: values.bo_padrao,
    })
    handleUnidade(saved)
    emit('saved', saved)
    showSuccess('Processo realizado com sucesso.')
  } catch (error) {
    showError(normalizeError(error))
  } finally {
    setLoading(false)
  }
}

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) return

    handleUnidade(null)

    loadingGrid.value = true
    try {
      await catalogStore.loadUnitList()
    } catch (error) {
      showError(normalizeError(error))
    } finally {
      loadingGrid.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <Dialog
    :visible="visible"
    @update:visible="emit('update:visible', $event)"
    header="Unidades"
    modal
    contentClass="flex min-h-0 flex-1 flex-col"
    :contentStyle="{ scrollbarWidth: 'none' }"
    :style="{ width: '48rem', height: '34rem', maxWidth: '95vw', maxHeight: '90vh' }"
  >
    <FormPage
      class="shrink-0"
      v-if="canWrite('CADASTROS')"
      ref="formRef"
      :key="formKey"
      novalidate
      v-model:errors="formErrors"
      :initialValues="formData"
      :modelValues="formData"
      :fields="config.fields"
      @submit="onSubmit"
    >
      <div class="rounded-md border border-surface-200 p-5">
        <div class="grid grid-cols-12 gap-x-2">
          <div class="m-[4px] col-span-12 sm:col-span-3">
            <FloatLabel variant="on" class="min-w-0 flex-1">
              <InputText
                id="UnidadeDialog-cn_unidade"
                :modelValue="
                  selectedUnit?.cn_unidade == null ? '' : String(selectedUnit?.cn_unidade)
                "
                readonly
                fluid
                @keydown.delete.prevent="clearCode"
                @keydown.backspace.prevent="clearCode"
              />
              <label for="UnidadeDialog-cn_unidade">Código</label>
            </FloatLabel>
          </div>
          <FieldForm
            compact
            class="m-[4px] col-span-12 min-w-0 sm:col-span-4"
            name="an_descr"
            v-slot="{ invalid, field }"
          >
            <FloatLabel variant="on">
              <InputText
                id="UnidadeDialog-an_descr"
                maxlength="4000"
                v-model="formData.an_descr"
                :name="field"
                :invalid="invalid"
                fluid
              />
              <label for="UnidadeDialog-an_descr">Descrição</label>
            </FloatLabel>
          </FieldForm>
          <FieldForm
            compact
            class="m-[4px] col-span-12 min-w-0 sm:col-span-3"
            name="ca_sigla"
            v-slot="{ invalid, field }"
          >
            <FloatLabel variant="on">
              <InputText
                id="UnidadeDialog-ca_sigla"
                v-model="formData.ca_sigla"
                :name="field"
                :invalid="invalid"
                maxlength="10"
                fluid
              />
              <label for="UnidadeDialog-ca_sigla">Sigla</label>
            </FloatLabel>
          </FieldForm>
          <div class="m-[4px] col-span-12 flex items-center gap-2 sm:col-span-2">
            <Checkbox inputId="UnidadeDialog-bo_padrao" v-model="formData.bo_padrao" binary />
            <label for="UnidadeDialog-bo_padrao">Padrão</label>
          </div>
        </div>
      </div>
    </FormPage>
    <DataTable
      :value="records"
      :loading="loadingGrid"
      size="small"
      scrollable
      scrollHeight="flex"
      class="mt-4 min-h-24 flex-1"
    >
      <template #empty><GridEmptyMessage v-if="!loadingGrid" /></template>
      <Column v-if="canWrite('CADASTROS')" header="Ações">
        <template #body="{ data }">
          <Button
            icon="pi pi-pencil"
            severity="secondary"
            outlined
            class="cursor-pointer"
            aria-label="Editar"
            @click="handleUnidade(data)"
          />
        </template>
      </Column>
      <Column
        field="cn_unidade"
        header="Código"
        style="width: 72px"
        bodyStyle="text-align: right"
      />
      <Column field="an_descr" header="Descrição" />
      <Column field="ca_sigla" header="Sigla" />
      <Column field="bo_padrao" header="Padrão">
        <template #body="{ data }">{{ data.bo_padrao ? 'Sim' : 'Não' }}</template>
      </Column>
    </DataTable>
    <template v-if="canWrite('CADASTROS')" #footer>
      <div class="flex w-full justify-end gap-2 border-t border-surface-200 pt-4">
        <Button
          type="button"
          label="Fechar"
          severity="secondary"
          :disabled="loading"
          @click="emit('update:visible', false)"
        />
        <Button
          type="button"
          label="Gravar"
          :disabled="loading"
          :loading="loading"
          @click="formRef?.submit()"
        />
      </div>
    </template>
  </Dialog>
</template>
