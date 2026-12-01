<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import GridPage from '@/components/pages/GridPage.vue'
import type { TClientePesquisa } from '@/interface/pages/OrdemServicoPage'
import { maskCpf, maskCnpj } from '@/services/util.service'
import { useAppToast } from '@/services/toast.service'
import { useUtilStore } from '@/stores/util.store'

const props = defineProps<{
  visible: boolean
  allowCreate: boolean
  loadCustomers: () => Promise<{ dados: TClientePesquisa[] }>
}>()
const emit = defineEmits<{
  'update:visible': [visible: boolean]
  selected: [customer: TClientePesquisa]
  create: []
}>()

const { normalizeError } = useUtilStore()
const { showError } = useAppToast()
const buscaCliente = ref('')
const carregandoClientes = ref(false)
const clientes = ref<TClientePesquisa[]>([])
const colunasCliente = [
  { field: 'cn_pessoa', header: 'Código', width: 72, align: 'right' },
  { field: 'nome', header: 'Nome' },
  { field: 'documento', header: 'Documento', width: 170 },
]

function normalizarBusca(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

const clientesFiltrados = computed(() => {
  const busca = normalizarBusca(buscaCliente.value)
  const digitos = /^[\d.\/\s-]+$/.test(busca) ? busca.replace(/\D/g, '') : ''
  return clientes.value
    .map((pessoa) => {
      const { an_nome, an_razao_social, ca_cpf, ca_cnpj } = pessoa
      return {
        ...pessoa,
        nome: an_nome ?? an_razao_social ?? '',
        documento: ca_cpf ? maskCpf(ca_cpf) : maskCnpj(ca_cnpj ?? ''),
      }
    })
    .filter(
      ({ cn_pessoa, nome, documento }) =>
        normalizarBusca(nome).includes(busca) ||
        (digitos &&
          (String(cn_pessoa) === digitos || documento.replace(/\D/g, '').includes(digitos))),
    )
})

watch(
  () => props.visible,
  async (visible, _, onCleanup) => {
    if (!visible) return
    let current = true
    onCleanup(() => {
      current = false
    })
    buscaCliente.value = ''
    clientes.value = []
    carregandoClientes.value = true
    try {
      const { dados } = await props.loadCustomers()
      if (current) clientes.value = dados
    } catch (error) {
      if (current) showError(normalizeError(error))
    } finally {
      if (current) carregandoClientes.value = false
    }
  },
  { immediate: true },
)

function escolherCliente(customer: TClientePesquisa) {
  emit('selected', customer)
  emit('update:visible', false)
}
</script>

<template>
  <Dialog
    :visible="visible"
    @update:visible="emit('update:visible', $event)"
    header="Selecionar cliente"
    modal
    contentClass="flex min-h-0 flex-1 flex-col gap-3"
    :style="{ width: '48rem', maxWidth: '96vw', height: 'min(32rem, 92dvh)' }"
  >
    <div class="flex gap-2">
      <InputText
        v-model="buscaCliente"
        class="min-w-0 flex-1"
        placeholder="Pesquisar código, nome ou documento"
        aria-label="Pesquisar código, nome ou documento"
        autofocus
      />
      <Button
        v-if="allowCreate"
        type="button"
        icon="pi pi-plus"
        aria-label="Cadastrar cliente"
        @click="emit('create')"
      />
    </div>
    <GridPage
      :loading="carregandoClientes"
      class="min-h-0 flex-1"
      :items="clientesFiltrados"
      data-key="cn_pessoa"
      :columns="colunasCliente"
      :row-class="() => 'cursor-pointer hover:bg-surface-100!'"
      table-min-width="24rem"
      scroll-height="flex"
      @row-click="escolherCliente($event.data)"
    >
      <template #cell-nome="{ data }">
        <button
          type="button"
          class="cursor-pointer text-left"
          @click.stop="escolherCliente(data)"
        >
          {{ data.nome }}
        </button>
      </template>
    </GridPage>
    <template #footer>
      <Button label="Fechar" severity="secondary" @click="emit('update:visible', false)" />
    </template>
  </Dialog>
</template>
