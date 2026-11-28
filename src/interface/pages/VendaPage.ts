import type { IDialogProps } from '@/interface/dialog'
import type { IAdmOrdemServico, ICadPessoa, IAdmVenda } from '@/interface/tables'
import type { IPageResponse } from '@/interface/api-response'

export type TSaleCustomer = Pick<
  ICadPessoa,
  'an_nome' | 'an_razao_social' | 'ca_cpf' | 'ca_cnpj' | 'an_email' | 'an_telefone'
> & {
  endereco:
    | (Pick<NonNullable<ICadPessoa['endereco']>, 'an_logradouro' | 'an_numero' | 'an_cidade'> & {
        estado: { ca_uf: string } | null
      })
    | null
}

export interface IFormItemVenda {
  ca_tipo: 'PROD' | 'SERV'
  cn_produto: number | null
  cn_servico: number | null
  qt_quantidade: number | null
  vl_unitario: number | null
}

export interface IManutItemVenda {
  ca_tipo: 'PROD' | 'SERV'
  cn_produto: number | null
  cn_servico: number | null
  qt_quantidade: number
  vl_unitario: number
}

export interface IAjustesVenda {
  vl_desconto_prod: number
  vl_acrescimo_prod: number
  vl_desconto_serv: number
  vl_acrescimo_serv: number
}

export interface IManutVenda extends IAjustesVenda {
  cn_pessoa: string | number
  cn_ordem?: string | number | null
  ca_chave_requisicao?: string
  an_obs: string
  itens: IManutItemVenda[]
}

export interface ITimeReport {
  cn_item: string
  cn_ordem: string
  nu_ordem: number
  an_descr: string
  an_cliente: string
  an_responsavel: string
  qt_quantidade: number
  qt_tempo_segundos: number
  dt_finalizacao: string
  intervalos: { dt_inicio: string; dt_fim: string; qt_segundos: number; ca_encerramento: string }[]
}

export interface ITimeReportResponse extends IPageResponse<ITimeReport> {
  resumo: {
    qt_servicos: number
    qt_media_segundos: number
    qt_menor_segundos: number
    qt_maior_segundos: number
  }
}

export interface ISaleReportResponse extends IPageResponse<IAdmVenda> {
  resumo: { qt_vendas: number; vl_total: number }
}

export interface ISaleDraftItem extends IManutItemVenda {
  an_descr: string
  vl_total: number
}

export interface IFormVenda extends IAjustesVenda {
  cn_pessoa: string | number | null
  cn_ordem: string | number | null
  an_obs: string
  ca_chave_requisicao: string
  itens: ISaleDraftItem[]
}

export interface IManutVendaDialogProps extends IDialogProps {
  order?: IAdmOrdemServico | null
  sale?: IAdmVenda | null
  readOnly?: boolean
}
