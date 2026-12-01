import type { IManutEndereco, IManutPessoa } from '@/interface/pages/PessoaPage'
import type { IManutProduto } from '@/interface/pages/ProdutoPage'
import type { IManutServico } from '@/interface/pages/ServicoPage'
import type {
  IManutClassificacaoOrdemServico,
  IManutOrdemServico,
  TManutItemOrdemServico,
  TServiceOrderStatus,
  TServiceOrderCode,
} from '@/interface/pages/OrdemServicoPage'

export interface IClassificacaoOrdemServico extends IManutClassificacaoOrdemServico {
  cn_classificacao_os: TServiceOrderCode
}

export type TCardOrdemServico = Pick<
  IAdmOrdemServico,
  | 'cn_ordem'
  | 'nm_numero'
  | 'cn_classificacao_os'
  | 'ca_status'
  | 'an_cliente'
  | 'an_placa'
  | 'an_marca'
  | 'an_modelo'
  | 'dt_entrada'
  | 'dt_previsao'
  | 'dt_inicio'
  | 'cn_venda'
  | 'bo_pode_reabrir'
> & { bo_tem_itens: boolean }

export interface IAdmOrdemServico extends IManutOrdemServico {
  an_responsavel: string
  responsaveis: import('@/interface/pages/OrdemServicoPage').IServiceOrderEmployee[]
  cn_venda: string | null
  bo_pode_reabrir: boolean
  ca_status: TServiceOrderStatus
  an_motivo_cancelamento: string
  dt_inicio: string | null
  cn_ordem: TServiceOrderCode
  nm_numero: number
  an_cliente: string
  itens: TItemOrdemServico[]
}

export interface IAdmPerfil {
  cn_perfil?: string | number
  an_descr?: string
  bo_sts_reg?: boolean
  dt_inc: Date
  dt_alt: Date
}

export interface ICadEndereco extends Omit<IManutEndereco, 'cn_estado'> {
  cn_estado: string | null
}

export interface ICadPessoa extends Omit<IManutPessoa, 'endereco'> {
  cn_pessoa: string
  dt_inc: string
  dt_alt: string
  endereco: ICadEndereco | null
}

export interface IAdmProduto extends IManutProduto {
  cn_produto: number
}

export interface IAdmServico extends IManutServico {
  cn_servico: number
}

export interface IAdmUsuario {
  cn_usuario?: string | number
  an_email?: string
  an_nome?: string
  an_perfil?: string
  cn_perfil?: string | number | null
  bo_sts_reg?: boolean
  dt_inc: Date
  dt_alt: Date
}

export interface IItemVenda {
  ca_tipo: 'PROD' | 'SERV'
  cn_produto: number | null
  cn_servico: number | null
  an_descr: string
  qt_quantidade: number
  vl_unitario: number
  vl_total: number
}

export type TLinhaVenda = Pick<
  IAdmVenda,
  'cn_venda' | 'nm_ordem' | 'an_cliente' | 'ca_status' | 'vl_total' | 'dt_inc' | 'dt_faturamento'
>

export interface IAdmVenda {
  cn_venda: string
  cn_pessoa: string
  cn_ordem: string | null
  nm_ordem: number | null
  ca_status: 'ABERTA' | 'CANCELADA' | 'FATURADA'
  an_cliente: string
  ca_documento: string
  an_email: string
  an_telefone: string
  an_endereco: string
  an_obs: string
  dt_faturamento: string | null
  dt_inc: string
  vl_desconto_prod: number
  vl_acrescimo_prod: number
  vl_desconto_serv: number
  vl_acrescimo_serv: number
  vl_total: number
  itens: IItemVenda[]
}

export interface IEndEstado {
  cn_estado: string
  an_descr: string
  ca_uf: string
}

export type TItemOrdemServico = TManutItemOrdemServico & {
  cn_item: TServiceOrderCode
  an_descr: string
  ca_unidade: string
  vl_total: number
}
