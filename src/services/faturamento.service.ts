import type { IAdmVenda } from '@/interface/tables'
import { apiPage, apiRequest } from '@/services/api.service'
import type { IManutVenda, TSaleCustomer } from '@/interface/pages/VendaPage'

export function getSaleCustomer(id: string | number, orderId?: string | number) {
  return apiRequest<TSaleCustomer>('/faturamento/cliente', {
    cn_pessoa: id,
    cn_ordem: orderId,
  })
}

export function getSalesPage(
  page: number,
  limit: number,
  search: string,
  status?: IAdmVenda['ca_status'] | null,
) {
  return apiPage<IAdmVenda>(
    '/faturamento/vendas/view',
    page,
    limit,
    search,
    status ? { ca_status: status } : {},
  )
}

export function getSale(id: string) {
  return apiRequest<IAdmVenda>('/faturamento/vendas/detalhar', { cn_venda: id })
}

export function createSale(values: IManutVenda) {
  return apiRequest<IAdmVenda>('/faturamento/vendas/manut', values)
}

export function faturarVenda(cn_venda: string, values: IManutVenda) {
  return apiRequest<IAdmVenda>('/faturamento/vendas/faturar/manut', { ...values, cn_venda })
}

export function movimentarVenda(cn_venda: string, acao: 'cancelar' | 'estornar') {
  return apiRequest<IAdmVenda>(`/faturamento/vendas/${acao}/manut`, { cn_venda })
}

export const statusVenda = [
  { value: 'ABERTA', label: 'Aberta', severity: 'info' },
  { value: 'CANCELADA', label: 'Cancelada', severity: 'danger' },
  { value: 'FATURADA', label: 'Faturada', severity: 'success' },
] as const
