import logo from '@/assets/img/logo_clara.png'
import type { ILinhaRelatorioOs } from '@/services/relatorio-os.service'
import type { IAdmOrdemServico, IAdmVenda } from '@/interface/tables'
import { statusVenda } from '@/services/faturamento.service'
import {
  formatCurrencyOrdem as moeda,
  getStatusOrdem,
  mascararPlaca,
} from '@/services/ordem-servico.service'
import { formatDateTime, maskCnpj, maskCpf, maskTelefone } from '@/services/util.service'

interface IItemImpressao {
  ca_tipo: string
  an_descr: string
  qt_quantidade: number
  vl_unitario: number
  vl_total: number
}

interface IDocumentoImpressao {
  titulo: string
  dados: readonly (readonly [string, string | number | null | undefined])[]
  itens: IItemImpressao[]
  total?: number
  ajustes?: readonly (readonly [string, number])[]
  observacao?: string
  labelObservacao?: string
}

export function podeImprimirOrdem(ordem: Pick<IAdmOrdemServico, 'ca_status' | 'dt_inicio'>) {
  return (
    ordem.ca_status === 'ABERTO' ||
    ordem.ca_status === 'EM_ANDAMENTO' ||
    ordem.ca_status === 'FINALIZADO' ||
    (ordem.ca_status === 'CANCELADO' && !!ordem.dt_inicio)
  )
}

export async function imprimirOrdem(
  ordem: IAdmOrdemServico,
  usuario: string,
  classificacao?: string,
) {
  if (!podeImprimirOrdem(ordem)) return
  return imprimir(
    {
      titulo: 'Ordem de serviço #' + String(ordem.nm_numero).padStart(6, '0'),
      dados: [
        ['Cliente', ordem.an_cliente],
        ['Status', getStatusOrdem(ordem.ca_status).label],
        ['Entrada', formatDateTime(ordem.dt_entrada)],
        ['Previsão de entrega', ordem.dt_previsao ? formatDateTime(ordem.dt_previsao) : ''],
        ['Placa', mascararPlaca(ordem.an_placa)],
        ['Veículo', [ordem.an_marca, ordem.an_modelo, ordem.nm_ano].filter(Boolean).join(' ')],
        ['Classificação', classificacao],
        ['Responsáveis', ordem.an_responsavel],
      ],
      itens: ordem.itens,
      observacao: ordem.an_solicitacao,
      labelObservacao: 'Solicitação do cliente',
    },
    usuario,
  )
}

export async function imprimirVenda(venda: IAdmVenda, usuario: string) {
  const documento =
    venda.ca_documento.replace(/\D/g, '').length === 11
      ? maskCpf(venda.ca_documento)
      : maskCnpj(venda.ca_documento)
  return imprimir(
    {
      titulo: 'Venda #' + venda.cn_venda,
      dados: [
        ['Cliente', venda.an_cliente],
        ['Documento', documento],
        ['Telefone', maskTelefone(venda.an_telefone)],
        ['O.S.', venda.nm_ordem ? String(venda.nm_ordem).padStart(6, '0') : ''],
        ['Status', statusVenda.find(({ value }) => value === venda.ca_status)?.label],
        ['Inclusão', formatDateTime(venda.dt_inc)],
        ['Faturamento', venda.dt_faturamento ? formatDateTime(venda.dt_faturamento) : ''],
      ],
      itens: venda.itens,
      ajustes: [
        ['Desconto em produtos', -venda.vl_desconto_prod],
        ['Acréscimo em produtos', venda.vl_acrescimo_prod],
        ['Desconto em serviços', -venda.vl_desconto_serv],
        ['Acréscimo em serviços', venda.vl_acrescimo_serv],
      ],
      total: venda.vl_total,
      observacao: venda.an_obs,
      labelObservacao: 'Observação',
    },
    usuario,
  )
}

function criarPaginaImpressao(titulo: string) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;'
  document.body.append(frame)

  const pagina = frame.contentDocument
  const janela = frame.contentWindow
  if (!pagina || !janela) {
    frame.remove()
    throw new Error('Não foi possível abrir a impressão.')
  }

  pagina.title = titulo
  pagina.documentElement.lang = 'pt-BR'
  return { frame, pagina, janela }
}

function adicionar<K extends keyof HTMLElementTagNameMap>(
  pai: HTMLElement,
  tag: K,
  texto?: string,
) {
  const elemento = pai.ownerDocument.createElement(tag)
  if (texto !== undefined) elemento.textContent = texto
  pai.append(elemento)
  return elemento
}

const estiloCabecalho = `
  .titulo { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .titulo img { width: 26mm; max-height: 12mm; object-fit: contain; }
  .titulo h1 { font-size: 17pt; margin: 0 0 8px; }
  .subtitulo { margin: 0; }
`

function adicionarCabecalho(pai: HTMLElement, titulo: string, usuario: string) {
  const linhaTitulo = adicionar(pai, 'div')
  linhaTitulo.className = 'titulo'
  const texto = adicionar(linhaTitulo, 'div')
  adicionar(texto, 'h1', titulo)
  adicionar(
    texto,
    'p',
    'Usuário: ' + usuario + ' · ' + formatarDataRelatorio(new Date()),
  ).className = 'subtitulo'
  const imagem = adicionar(linhaTitulo, 'img')
  imagem.src = new URL(logo, window.location.href).href
  imagem.alt = 'AutoGarage'
  return imagem
}

async function imprimir(dados: IDocumentoImpressao, usuario: string) {
  const { frame, pagina, janela } = criarPaginaImpressao(dados.titulo)
  try {
    adicionar(
      pagina.head,
      'style',
      `
      @page { size: A4; margin: 14mm; }
      body { font: 7pt Arial, sans-serif; color: #202020; margin: 0; }
      header { border-bottom: 1px solid #444; margin-bottom: 14px; padding-bottom: 8px; }
      ${estiloCabecalho}
      h2 { font-size: 12pt; margin: 18px 0 6px; }
      dl { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; margin: 0; }
      dt { color: #444; font-size: 9pt; }
      dd { margin: 2px 0 0; font-weight: bold; overflow-wrap: anywhere; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      th, td { border-bottom: 1px solid #ccc; padding: 6px 4px; text-align: left; }
      .numero { text-align: right; white-space: nowrap; }
      .totais { margin-top: 12px; text-align: right; break-inside: avoid; }
      .totais p { margin: 4px 0; }
      .observacao { white-space: pre-wrap; overflow-wrap: anywhere; }
    `,
    )
    const header = adicionar(pagina.body, 'header')
    const imagem = adicionarCabecalho(header, dados.titulo, usuario)
    const informacoes = adicionar(pagina.body, 'dl')
    for (const [rotulo, valor] of dados.dados) {
      if (valor == null || valor === '') continue
      const campo = adicionar(informacoes, 'div')
      adicionar(campo, 'dt', rotulo)
      adicionar(campo, 'dd', String(valor))
    }

    adicionar(pagina.body, 'h2', 'Itens')
    if (dados.itens.length) {
      const tabela = adicionar(pagina.body, 'table')
      const topo = adicionar(adicionar(tabela, 'thead'), 'tr')
      for (const [indice, rotulo] of [
        'Tipo',
        'Descrição',
        'Qtd.',
        ...(dados.total === undefined ? [] : ['Vl. unitário', 'Total']),
      ].entries()) {
        const coluna = adicionar(topo, 'th', rotulo)
        coluna.scope = 'col'
        if (indice > 1) coluna.className = 'numero'
      }
      const corpo = adicionar(tabela, 'tbody')
      for (const item of dados.itens) {
        const linha = adicionar(corpo, 'tr')
        adicionar(linha, 'td', ['PROD', 'PRODUTO'].includes(item.ca_tipo) ? 'Produto' : 'Serviço')
        adicionar(linha, 'td', item.an_descr)
        adicionar(
          linha,
          'td',
          item.qt_quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 }),
        ).className = 'numero'
        if (dados.total !== undefined) {
          adicionar(linha, 'td', moeda(item.vl_unitario)).className = 'numero'
          adicionar(linha, 'td', moeda(item.vl_total)).className = 'numero'
        }
      }
    } else {
      adicionar(pagina.body, 'p', 'Nenhum item registrado.')
    }

    if (dados.total !== undefined) {
      const totais = adicionar(pagina.body, 'div')
      totais.className = 'totais'
      for (const [rotulo, valor] of dados.ajustes ?? []) {
        if (valor) adicionar(totais, 'p', rotulo + ' ' + moeda(valor))
      }
      adicionar(totais, 'strong', 'Total ' + moeda(dados.total))
    }
    if (dados.observacao?.trim()) {
      adicionar(pagina.body, 'h2', dados.labelObservacao)
      adicionar(pagina.body, 'p', dados.observacao).className = 'observacao'
    }

    await imagem.decode().catch(() => imagem.remove())
    abrirImpressao(frame, janela)
  } catch (error) {
    frame.remove()
    throw error
  }
}

function abrirImpressao(frame: HTMLIFrameElement, janela: Window) {
  janela.addEventListener('afterprint', () => frame.remove(), { once: true })
  try {
    janela.print()
  } catch (error) {
    frame.remove()
    throw error
  }
}

const dataHoraRelatorio = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatarDataRelatorio(data: Date | string | null) {
  return data ? dataHoraRelatorio.format(new Date(data)) : ''
}

type TColunaRelatorio = readonly [titulo: string, largura: string, numerico?: boolean]

export function imprimirRelatorioOs(
  ordens: ILinhaRelatorioOs[],
  filtros: readonly (readonly [string, string])[],
  usuario: string,
) {
  const campos = [
    ['O.S.', '7%', true],
    ['Cliente', '17%'],
    ['Status', '12%'],
    ['Placa', '9%'],
    ['Marca', '12%'],
    ['Modelo', '13%'],
    ['Entrada', '15%', true],
    ['Previsão', '15%', true],
  ] as const
  const registros = ordens.map((ordem) => [
    String(ordem.nm_numero).padStart(6, '0'),
    ordem.an_cliente,
    getStatusOrdem(ordem.ca_status).label,
    mascararPlaca(ordem.an_placa),
    ordem.an_marca,
    ordem.an_modelo,
    formatarDataRelatorio(ordem.dt_entrada),
    formatarDataRelatorio(ordem.dt_previsao),
  ])
  return imprimirRelatorio('Relatório de O.S', campos, registros, filtros, usuario)
}

export async function imprimirRelatorio(
  titulo: string,
  campos: readonly TColunaRelatorio[],
  registros: readonly (readonly string[])[],
  filtros: readonly (readonly [string, string])[],
  usuario: string,
  totalFaturamento?: string,
) {
  const { frame, pagina, janela } = criarPaginaImpressao(titulo)
  try {
    adicionar(
      pagina.head,
      'style',
      `
      @page {
        size: A4 landscape;
        margin: 11mm 12mm 16mm;
        @top-center { content: " "; }
        @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 9pt Arial; }
      }
      body { margin: 0; color: #202020; font: 7pt Arial, sans-serif; }
      table { width: 100%; table-layout: fixed; border-collapse: collapse; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      th, td { padding: 6px 4px; border-bottom: 1px solid #ccc; text-align: left; overflow-wrap: anywhere; }
      th { vertical-align: bottom; }
      .numero { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .cabecalho { padding: 0 0 10px; font-weight: normal; }
      ${estiloCabecalho}
      .resumo { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-top: 8px; }
      .filtros { margin: 0; }
      .registros { margin: 0 0 0 auto; font-size: 11pt; font-weight: bold; white-space: nowrap; }
      .vazio { text-align: center; padding-top: 10px; }
      .total-faturamento { margin: 10px 0 0; text-align: right; font-size: 11pt; font-weight: bold; break-inside: avoid; }
    `,
    )
    const tabela = adicionar(pagina.body, 'table')
    const grupoColunas = adicionar(tabela, 'colgroup')
    for (const [, largura] of campos) adicionar(grupoColunas, 'col').style.width = largura
    const topo = adicionar(tabela, 'thead')
    const cabecalho = adicionar(adicionar(topo, 'tr'), 'td')
    cabecalho.colSpan = campos.length
    cabecalho.className = 'cabecalho'
    const imagem = adicionarCabecalho(cabecalho, titulo, usuario)

    const resumo = adicionar(cabecalho, 'div')
    resumo.className = 'resumo'
    const filtrosAplicados = filtros.filter(([, valor]) => valor.trim())
    if (filtrosAplicados.length) {
      const textoFiltros = adicionar(resumo, 'p')
      textoFiltros.className = 'filtros'
      adicionar(textoFiltros, 'strong', 'Filtros: ')
      textoFiltros.append(
        filtrosAplicados.map(([rotulo, valor]) => rotulo + ': ' + valor).join(', '),
      )
    }
    adicionar(resumo, 'p', 'Registros: ' + registros.length).className = 'registros'

    const colunas = adicionar(topo, 'tr')
    for (const [rotulo, , numerico] of campos) {
      const coluna = adicionar(colunas, 'th', rotulo)
      coluna.scope = 'col'
      if (numerico) coluna.className = 'numero'
    }
    const corpo = adicionar(tabela, 'tbody')
    for (const dados of registros) {
      const linha = adicionar(corpo, 'tr')
      for (const [indice, valor] of dados.entries()) {
        const celula = adicionar(linha, 'td', valor)
        if (campos[indice]?.[2]) celula.className = 'numero'
      }
    }
    if (!registros.length) {
      const mensagem = adicionar(adicionar(corpo, 'tr'), 'td', 'Nenhum registro localizado')
      mensagem.colSpan = campos.length
      mensagem.className = 'vazio'
    }
    if (totalFaturamento !== undefined) {
      adicionar(pagina.body, 'p', 'Total do faturamento: ' + totalFaturamento).className =
        'total-faturamento'
    }
    await imagem.decode().catch(() => imagem.remove())
    abrirImpressao(frame, janela)
  } catch (error) {
    frame.remove()
    throw error
  }
}
