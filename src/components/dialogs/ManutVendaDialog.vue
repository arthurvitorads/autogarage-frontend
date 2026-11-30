<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Fieldset from 'primevue/fieldset'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import CampoValor from '@/components/field/CampoValor.vue'
import ManutPessoaDialog from '@/components/dialogs/ManutPessoaDialog.vue'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import GridPage from '@/components/pages/GridPage.vue'
import type { IAdmVenda, ICadPessoa } from '@/interface/tables'
import type {
  IManutVendaDialogProps,
  ISaleDraftItem,
  TSaleCustomer,
} from '@/interface/pages/VendaPage'
import type { IClienteOrdemServico } from '@/interface/pages/OrdemServicoPage'
import { SaleModel } from '@/models/sale.model'
import { getCatalogItemOptions } from '@/services/catalogo.service'
import {
  createSale,
  faturarVenda,
  getSaleCustomer,
  getSaleCustomers,
  statusVenda,
} from '@/services/faturamento.service'
import { calcularTotalItemOrdem, formatCurrencyOrdem } from '@/services/ordem-servico.service'
import { formatDateTime, maskCpf, maskCnpj, maskTelefone } from '@/services/util.service'
import { useAppToast } from '@/services/toast.service'
import { imprimirVenda } from '@/services/impressao.service'
import { useConfirmacao } from '@/composables/useConfirmacao'
import { useUtilStore } from '@/stores/util.store'
import config from '@/config/VendaPageConfig.json'

const props = defineProps<IManutVendaDialogProps>()
const emit = defineEmits<{ 'update:visible': [visible: boolean]; saved: [venda: IAdmVenda] }>()
const utilStore = useUtilStore()
const { canWrite, setLoading, normalizeError } = utilStore
const { showError, showWarn, showSuccess } = useAppToast()
const confirmar = useConfirmacao()
const vendaAtual = ref<IAdmVenda | null>(null)
const tituloId = useId()

async function imprimir() {
  if (!vendaAtual.value) return
  try {
    const usuario =
      utilStore.user?.an_nome || utilStore.user?.an_email || 'Usuário não identificado'
    await imprimirVenda(vendaAtual.value, usuario)
  } catch (error) {
    showError(normalizeError(error))
  }
}
const formData = reactive(SaleModel.createForm())
const item = reactive(SaleModel.createItem())
const itemVisible = ref(false)
const pessoaVisible = ref(false)
const pesquisaClienteVisible = ref(false)
const buscaCliente = ref('')
const carregandoClientes = ref(false)
const colunasCliente = [
  { field: 'cn_pessoa', header: 'Código', width: 72, align: 'right' },
  { field: 'nome', header: 'Nome' },
  { field: 'documento', header: 'Documento', width: 170 },
]
const codigoProduto = ref('')
const linhaEditando = ref<ISaleDraftItem | null>(null)
const catalogo = ref<Awaited<ReturnType<typeof getCatalogItemOptions>>['dados'] | null>(null)
const clientes = ref<Awaited<ReturnType<typeof getSaleCustomers>>['dados']>([])
const cliente = ref<TSaleCustomer | null>(null)
const carregando = ref(false)
const gravando = ref(false)
const editavel = computed(
  () => !props.readOnly && (!vendaAtual.value || vendaAtual.value.ca_status === 'ABERTA'),
)
const numeroOrdem = computed(() => vendaAtual.value?.nm_ordem ?? props.order?.nm_numero)
const tipoItem = [
  { label: 'Produto', value: 'PROD' },
  { label: 'Serviço', value: 'SERV' },
]
const grupos = [
  {
    tipo: 'PROD',
    titulo: 'Produtos',
    desconto: 'vl_desconto_prod',
    acrescimo: 'vl_acrescimo_prod',
  },
  {
    tipo: 'SERV',
    titulo: 'Serviços',
    desconto: 'vl_desconto_serv',
    acrescimo: 'vl_acrescimo_serv',
  },
] as const
function normalizarBusca(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

const clientesFiltrados = computed(() => {
  const busca = normalizarBusca(buscaCliente.value)
  const digitos = /^[\d.\/\s-]+$/.test(busca) ? busca.replace(/\D/g, '') : ''
  return clientes.value
    .map((pessoa) => {
      const { cn_pessoa, an_nome, an_razao_social, ca_cpf, ca_cnpj } = pessoa
      return {
        cn_pessoa,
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

const dadosVendaCliente = computed(() =>
  String(vendaAtual.value?.cn_pessoa) === String(formData.cn_pessoa) ? vendaAtual.value : null,
)

const referencias = computed(() =>
  item.ca_tipo === 'PROD' ? (catalogo.value?.produtos ?? []) : (catalogo.value?.servicos ?? []),
)
const campoReferencia = computed(() => (item.ca_tipo === 'PROD' ? 'cn_produto' : 'cn_servico'))
const referencia = computed(() =>
  referencias.value.find(
    (registro) => registro[campoReferencia.value] === item[campoReferencia.value],
  ),
)
const linhas = computed(() => formData.itens.map((data, indice) => ({ ...data, indice })))
const totais = computed(() =>
  grupos.map((grupo) => {
    const subtotal = formData.itens
      .filter((linha) => linha.ca_tipo === grupo.tipo)
      .reduce((soma, linha) => soma + Math.round(linha.vl_total * 100), 0)
    const total =
      subtotal +
      Math.round((formData[grupo.acrescimo] || 0) * 100) -
      Math.round((formData[grupo.desconto] || 0) * 100)
    return { ...grupo, subtotal: subtotal / 100, total: total / 100 }
  }),
)
const totalVenda = computed(() => totais.value.reduce((soma, grupo) => soma + grupo.total, 0))
const nomeCliente = computed(
  () =>
    cliente.value?.an_nome ??
    cliente.value?.an_razao_social ??
    dadosVendaCliente.value?.an_cliente ??
    props.order?.an_cliente ??
    '',
)
const documento = computed(() => {
  const doc =
    cliente.value?.ca_cpf || cliente.value?.ca_cnpj || dadosVendaCliente.value?.ca_documento || ''
  return doc.replace(/\D/g, '').length === 11 ? maskCpf(doc) : maskCnpj(doc)
})
const endereco = computed(() => {
  const dados = cliente.value?.endereco
  if (!dados) return cliente.value ? '' : (dadosVendaCliente.value?.an_endereco ?? '')
  return [dados.an_logradouro, dados.an_numero, dados.an_cidade, dados.estado?.ca_uf]
    .filter(Boolean)
    .join(', ')
})

function limparItem() {
  codigoProduto.value = ''
  Object.assign(item, SaleModel.createItem(), { ca_tipo: item.ca_tipo })
  linhaEditando.value = null
}

function trocarTipo() {
  codigoProduto.value = ''
  item.cn_produto = null
  item.cn_servico = null
  item.vl_unitario = 0
}

function selecionaReferencia(id: number | null) {
  item[campoReferencia.value] = id
  item.vl_unitario = referencia.value?.vl_preco ?? 0
  if (item.ca_tipo === 'PROD') codigoProduto.value = referencia.value?.an_referencia ?? ''
}

function alterarReferenciaProduto(valor: string) {
  codigoProduto.value = valor
  if (valor.trim()) return

  Object.assign(item, SaleModel.createItem())
}

function pesquisarCodigo() {
  const codigo = codigoProduto.value.trim().toUpperCase()
  if (!codigo) return
  const produtos = catalogo.value?.produtos ?? []
  const produto = produtos.find(
    (registro) => registro.an_referencia?.trim().toUpperCase() === codigo,
  )
  if (produto?.cn_produto === undefined) {
    showWarn('Registro não localizado')
    focarCodigo()
    return
  }
  selecionaReferencia(produto.cn_produto)
}

function focarCodigo() {
  const campo = document.querySelector<HTMLInputElement>('#venda-item-codigo')
  campo?.focus()
  campo?.select()
}

function abrirItem() {
  limparItem()
  itemVisible.value = true
}

watch(itemVisible, (visible) => {
  if (!visible) limparItem()
})

function selecionarPessoa(pessoa: ICadPessoa) {
  if (!pessoa.bo_sts_reg || !pessoa.bo_categ_cliente) return
  escolherCliente(pessoa.cn_pessoa)
}

function aplicarItem() {
  const atual = linhaEditando.value
  const nome =
    referencia.value?.an_nome ??
    (atual?.ca_tipo === item.ca_tipo &&
    atual.cn_produto === item.cn_produto &&
    atual.cn_servico === item.cn_servico
      ? atual.an_descr
      : '')
  if (
    !nome ||
    !item.qt_quantidade ||
    item.qt_quantidade < 0 ||
    item.vl_unitario === null ||
    item.vl_unitario < 0
  ) {
    showWarn('Informe o item, a quantidade e o preço unitário.')
    return
  }
  try {
    const indice = atual
      ? formData.itens.indexOf(atual)
      : item.ca_tipo === 'PROD' && item.cn_produto !== null
        ? formData.itens.findIndex(
            (linha) => linha.ca_tipo === 'PROD' && linha.cn_produto === item.cn_produto,
          )
        : -1
    const acumulado = atual ? undefined : formData.itens[indice]
    const quantidade = acumulado
      ? (Math.round(acumulado.qt_quantidade * 1000) + Math.round(item.qt_quantidade * 1000)) / 1000
      : item.qt_quantidade
    const valorUnitario = acumulado?.vl_unitario ?? item.vl_unitario
    const dados: ISaleDraftItem = {
      ...(acumulado ?? item),
      qt_quantidade: quantidade,
      vl_unitario: valorUnitario,
      an_descr: acumulado?.an_descr ?? nome,
      vl_total: calcularTotalItemOrdem(quantidade, valorUnitario),
    }
    if (indice >= 0) formData.itens.splice(indice, 1, dados)
    else formData.itens.push(dados)
    limparItem()
    if (atual) itemVisible.value = false
    else focarCodigo()
  } catch (error) {
    showError(normalizeError(error))
  }
}

function acaoItem({ action, data }: { action: string; data: ISaleDraftItem & { indice: number } }) {
  const linha = formData.itens[data.indice]
  if (!linha) return
  if (action === 'edit') {
    linhaEditando.value = linha
    Object.assign(item, linha)
    codigoProduto.value = item.ca_tipo === 'PROD' ? (referencia.value?.an_referencia ?? '') : ''
    itemVisible.value = true
  } else if (action === 'remove') {
    if (linhaEditando.value === linha) limparItem()
    formData.itens.splice(data.indice, 1)
  }
}

async function gravar() {
  if (!editavel.value || gravando.value || carregando.value) return
  if (formData.cn_pessoa === null || !formData.itens.length) {
    showWarn('Selecione o cliente e adicione pelo menos um item.')
    return
  }
  if (linhaEditando.value) {
    showWarn('Confirme a edição do item antes de continuar.')
    return
  }
  if (totais.value.some((grupo) => grupo.total < 0)) {
    showWarn('O desconto excede o valor do grupo de itens.')
    return
  }
  const venda = vendaAtual.value
  if (venda && !(await confirmar())) return
  gravando.value = true
  setLoading(true)
  try {
    const { cn_pessoa, cn_ordem, ca_chave_requisicao, an_obs, itens, ...ajustes } = formData
    const entrada = {
      cn_pessoa,
      cn_ordem,
      an_obs: an_obs.trim(),
      ...ajustes,
      itens: itens.map(({ ca_tipo, cn_produto, cn_servico, qt_quantidade, vl_unitario }) => ({
        ca_tipo,
        cn_produto,
        cn_servico,
        qt_quantidade,
        vl_unitario,
      })),
    }
    const { dados } = venda
      ? await faturarVenda(venda.cn_venda, entrada)
      : await createSale({ ...entrada, ca_chave_requisicao })
    vendaAtual.value = dados
    Object.assign(formData, SaleModel.createForm(null, dados))
    limparItem()
    emit('saved', dados)
    showSuccess('Processo realizado com sucesso.')
  } catch (error) {
    showError(normalizeError(error))
  } finally {
    setLoading(false)
    gravando.value = false
  }
}

watch(
  () => props.visible,
  async (visible, _, onCleanup) => {
    if (!visible) return
    vendaAtual.value = props.sale ?? null
    Object.assign(formData, SaleModel.createForm(props.order, props.sale))
    Object.assign(item, SaleModel.createItem())
    linhaEditando.value = null
    itemVisible.value = false
    pesquisaClienteVisible.value = false
    catalogo.value = null
    clientes.value = []
    if (!editavel.value) return
    let atual = true
    onCleanup(() => {
      atual = false
    })
    carregando.value = true
    setLoading(true)
    try {
      const { dados } = await getCatalogItemOptions()
      if (atual) catalogo.value = dados
    } catch (error) {
      if (atual) showError(normalizeError(error))
    } finally {
      if (atual) carregando.value = false
      setLoading(false)
    }
  },
  { immediate: true },
)

function abrirPesquisaCliente() {
  buscaCliente.value = ''
  pesquisaClienteVisible.value = true
}

watch(pesquisaClienteVisible, async (visible, _, onCleanup) => {
  if (!visible) return
  let atual = true
  onCleanup(() => {
    atual = false
  })
  carregandoClientes.value = true
  clientes.value = []
  try {
    const { dados } = await getSaleCustomers()
    if (atual) clientes.value = dados
  } catch (error) {
    if (atual) showError(normalizeError(error))
  } finally {
    if (atual) carregandoClientes.value = false
  }
})

function escolherCliente(id: IClienteOrdemServico['cn_pessoa']) {
  formData.cn_pessoa = id
  pesquisaClienteVisible.value = false
}

watch([() => props.visible, () => formData.cn_pessoa], async ([visible, id], _, onCleanup) => {
  cliente.value = null
  if (!visible || id === null || !editavel.value) return
  let atual = true
  onCleanup(() => {
    atual = false
  })
  setLoading(true)
  try {
    const { dados } = await getSaleCustomer(id, formData.cn_ordem ?? undefined)
    if (atual) cliente.value = dados
  } catch (error) {
    if (atual) showError(normalizeError(error))
  } finally {
    setLoading(false)
  }
})
</script>

<template>
  <Dialog
    :visible="visible"
    :aria-labelledby="tituloId"
    modal
    contentClass="flex min-h-0 flex-1 flex-col gap-3"
    :style="{ width: '92rem', maxWidth: '96vw', height: 'min(58rem, 96dvh)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <template #header>
      <div class="mr-2 flex min-w-0 flex-1 items-center justify-between gap-2">
        <span :id="tituloId" class="p-dialog-title">
          {{ !editavel ? 'Detalhes da venda' : vendaAtual ? 'Faturar venda' : 'Registrar venda' }}
        </span>
        <Button
          v-if="vendaAtual"
          type="button"
          label="Imprimir"
          icon="pi pi-print"
          size="small"
          severity="secondary"
          outlined
          @click="imprimir"
        />
      </div>
    </template>
    <div v-if="numeroOrdem || vendaAtual" class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      <span v-if="numeroOrdem"><b>O.S.</b> #{{ String(numeroOrdem).padStart(6, '0') }}</span>
      <span v-if="vendaAtual"><b>Venda</b> #{{ vendaAtual.cn_venda }}</span>
      <span v-if="vendaAtual"
        ><b>Status</b>
        {{ statusVenda.find(({ value }) => value === vendaAtual?.ca_status)?.label }}</span
      >
      <span v-if="vendaAtual?.dt_faturamento"
        ><b>Dt. faturamento</b> {{ formatDateTime(vendaAtual.dt_faturamento) }}</span
      >
    </div>
    <Fieldset>
      <template #legend>
        <span class="flex items-center gap-2">
          Dados do cliente
          <template v-if="editavel && formData.cn_ordem === null">
            <Button
              type="button"
              icon="pi pi-search"
              size="small"
              :pt="{ icon: { style: { fontSize: '1.2rem' } } }"
              text
              aria-label="Pesquisar cliente"
              @click="abrirPesquisaCliente"
            />
          </template>
        </span>
      </template>
      <dl
        class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        :class="{ 'opacity-50': formData.cn_pessoa === null }"
      >
        <div class="min-w-0">
          <dt class="text-sm text-surface-500">Nome</dt>
          <dd class="min-h-5 break-words">{{ nomeCliente }}</dd>
        </div>
        <div>
          <dt class="text-sm text-surface-500">Documento</dt>
          <dd class="min-h-5">{{ documento }}</dd>
        </div>
        <div>
          <dt class="text-sm text-surface-500">Telefone</dt>
          <dd class="min-h-5">
            {{ maskTelefone(cliente?.an_telefone ?? dadosVendaCliente?.an_telefone ?? '') }}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-sm text-surface-500">E-mail</dt>
          <dd class="min-h-5 break-words">
            {{ cliente?.an_email ?? dadosVendaCliente?.an_email }}
          </dd>
        </div>
        <div class="min-w-0 sm:col-span-2">
          <dt class="text-sm text-surface-500">Endereço</dt>
          <dd class="min-h-5 break-words">{{ endereco }}</dd>
        </div>
      </dl>
    </Fieldset>
    <GridPage
      class="min-h-28 flex-1"
      :items="linhas"
      data-key="indice"
      :columns="config.itemColumns"
      :actions="editavel ? config.itemActions : []"
      scroll-height="flex"
      table-min-width="36rem"
      row-group-mode="subheader"
      group-rows-by="ca_tipo"
      sort-field="ca_tipo"
      :sort-order="1"
      @action="acaoItem"
    >
      <template v-if="editavel" #header>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            label="Adicionar"
            icon="pi pi-plus"
            class="mb-4"
            :disabled="carregando"
            @click="abrirItem"
          />
        </div>
      </template>
      <template #groupheader="{ data }"
        ><span class="font-semibold text-primary">{{
          data.ca_tipo === 'PROD' ? 'Produtos' : 'Serviços'
        }}</span></template
      >
      <template #cell-codigo="{ data }">
        {{ data.ca_tipo === 'PROD' ? data.cn_produto : data.cn_servico }}
      </template>
      <template #cell-ca_tipo="{ data }">{{
        data.ca_tipo === 'PROD' ? 'Produto' : 'Serviço'
      }}</template>
      <template #cell-qt_quantidade="{ data }">{{
        data.qt_quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
      }}</template>
      <template #cell-vl_unitario="{ data }">{{ formatCurrencyOrdem(data.vl_unitario) }}</template>
      <template #cell-vl_total="{ data }">{{ formatCurrencyOrdem(data.vl_total) }}</template>
    </GridPage>
    <p class="text-right font-semibold">Total {{ formatCurrencyOrdem(totalVenda) }}</p>
    <div class="grid gap-3 border-t border-surface-200 pt-3 lg:grid-cols-3">
      <section
        v-for="grupo in totais"
        :key="grupo.tipo"
        class="rounded border border-surface-200 p-2"
      >
        <p class="mb-1 flex justify-between gap-2 font-medium">
          {{ grupo.titulo }} <span>{{ formatCurrencyOrdem(grupo.total) }}</span>
        </p>
        <div class="grid grid-cols-2 gap-2">
          <div
            v-for="ajuste in [
              { campo: grupo.desconto, titulo: 'Desconto' },
              { campo: grupo.acrescimo, titulo: 'Acréscimo' },
            ]"
            :key="ajuste.campo"
          >
            <label :for="'venda-' + ajuste.campo" class="block text-sm">{{ ajuste.titulo }}</label>
            <CampoValor
              v-if="editavel"
              :id="'venda-' + ajuste.campo"
              :modelValue="formData[ajuste.campo]"
              @update:modelValue="formData[ajuste.campo] = $event ?? 0"
              fluid
            />
            <p v-else>{{ formatCurrencyOrdem(formData[ajuste.campo]) }}</p>
          </div>
        </div>
      </section>
      <div>
        <label for="venda-obs" class="block text-sm">Observação</label>
        <Textarea
          id="venda-obs"
          v-model="formData.an_obs"
          :readonly="!editavel"
          rows="2"
          maxlength="4000"
          class="resize-none"
          fluid
        />
      </div>
    </div>
    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-end gap-2">
        <Button
          label="Fechar"
          severity="secondary"
          :disabled="gravando"
          @click="emit('update:visible', false)"
        />
        <Button
          v-if="editavel"
          :label="vendaAtual ? 'Faturar' : 'Gravar'"
          :loading="gravando"
          :disabled="carregando"
          @click="gravar"
        />
      </div>
    </template>
  </Dialog>
  <Dialog
    v-model:visible="itemVisible"
    :header="linhaEditando ? 'Editar item da venda' : 'Adicionar produto ou serviço'"
    modal
    :style="{ width: '55rem', maxWidth: '95vw' }"
    @show="focarCodigo"
  >
    <Fieldset legend="Dados do item">
      <div class="grid grid-cols-12 gap-x-4 gap-y-5">
        <div class="col-span-12">
          <span id="venda-item-tipo" class="mb-1 block text-sm">Tipo</span>
          <SelectButton
            v-model="item.ca_tipo"
            :options="tipoItem"
            optionLabel="label"
            optionValue="value"
            :allowEmpty="false"
            aria-labelledby="venda-item-tipo"
            @change="trocarTipo"
          />
        </div>
        <FloatLabel v-if="item.ca_tipo === 'PROD'" variant="on" class="col-span-12 sm:col-span-3">
          <InputText
            id="venda-item-codigo"
            :modelValue="codigoProduto"
            fluid
            @update:modelValue="alterarReferenciaProduto($event ?? '')"
            @keydown.enter.prevent.stop="pesquisarCodigo"
          />
          <label for="venda-item-codigo">Referência</label>
        </FloatLabel>
        <FloatLabel
          variant="on"
          class="col-span-12"
          :class="item.ca_tipo === 'PROD' ? 'sm:col-span-9' : ''"
        >
          <Select
            inputId="venda-item-referencia"
            :modelValue="item[campoReferencia]"
            :options="referencias"
            optionLabel="an_nome"
            :optionValue="campoReferencia"
            filter
            fluid
            @update:modelValue="selecionaReferencia"
          />
          <label for="venda-item-referencia">{{
            item.ca_tipo === 'PROD' ? 'Produto' : 'Serviço'
          }}</label>
        </FloatLabel>
        <FloatLabel variant="on" class="col-span-12 sm:col-span-6">
          <InputNumber
            inputId="venda-item-quantidade"
            v-model="item.qt_quantidade"
            inputClass="text-right"
            :min="0"
            :max="999999999.999"
            :maxFractionDigits="3"
            locale="pt-BR"
            fluid
          />
          <label for="venda-item-quantidade">Quantidade</label>
        </FloatLabel>
        <FloatLabel variant="on" class="col-span-12 sm:col-span-6">
          <CampoValor id="venda-item-valor" v-model="item.vl_unitario" fluid />
          <label for="venda-item-valor">Vl. unitário</label>
        </FloatLabel>
      </div>
    </Fieldset>
    <template #footer>
      <Button label="Fechar" severity="secondary" @click="itemVisible = false" />
      <Button label="Gravar" @click="aplicarItem" />
    </template>
  </Dialog>
  <Dialog
    v-model:visible="pesquisaClienteVisible"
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
        v-if="canWrite('CADASTROS')"
        type="button"
        icon="pi pi-plus"
        aria-label="Cadastrar cliente"
        @click="pessoaVisible = true"
      />
    </div>
    <p v-if="carregandoClientes" role="status">Carregando clientes…</p>
    <GridPage
      v-else
      class="min-h-0 flex-1"
      :items="clientesFiltrados"
      data-key="cn_pessoa"
      :columns="colunasCliente"
      :row-class="() => 'cursor-pointer hover:bg-surface-100!'"
      table-min-width="24rem"
      scroll-height="flex"
      @row-click="escolherCliente($event.data.cn_pessoa)"
    >
      <template #cell-nome="{ data }">
        <button
          type="button"
          class="cursor-pointer text-left"
          @click.stop="escolherCliente(data.cn_pessoa)"
        >
          {{ data.nome }}
        </button>
      </template>
    </GridPage>
    <template #footer>
      <Button label="Fechar" severity="secondary" @click="pesquisaClienteVisible = false" />
    </template>
  </Dialog>
  <ManutPessoaDialog v-model:visible="pessoaVisible" @on-save="selecionarPessoa" />
</template>
