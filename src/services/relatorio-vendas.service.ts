import { apiRequest } from '@/services/api.service'
import type { IPageResponse } from '@/interface/api-response'
import type { IAdmVenda } from '@/interface/tables'

export interface ILinhaRelatorioVenda {
  cn_venda: string
  nm_ordem: number | null
  bo_com_ordem: boolean
  an_cliente: string
  ca_status: IAdmVenda['ca_status']
  vl_total: number
  dt_inc: string
  dt_faturamento: string | null
}

export interface ILinhaRankingVenda {
  ca_tipo: 'PROD' | 'SERV'
  codigo: number | null
  an_descr: string
  qt_quantidade: number
}

export function getClientesRelatorioVenda() {
  return apiRequest<{ cn_pessoa: string; an_cliente: string }[]>('/relatorios/vendas/param')
}

export async function getRelatorioVenda(filtros: Record<string, string | string[] | boolean[]>) {
  const limit = 100
  const consultar = (page: number) =>
    apiRequest<ILinhaRelatorioVenda[], IPageResponse<ILinhaRelatorioVenda>>(
      '/relatorios/vendas/view',
      { ...filtros, page, limit },
    )
  const primeira = await consultar(1)
  const vendas = [...primeira.dados]
  for (let page = 2; page <= primeira.pagination.totalPages; page++) {
    const { dados } = await consultar(page)
    vendas.push(...dados)
  }
  return vendas
}

export async function getRankingVenda(filtros: Record<string, string | string[]>) {
  const { dados } = await apiRequest<ILinhaRankingVenda[]>(
    '/relatorios/itensVendidos/view',
    filtros,
  )
  return dados
}
