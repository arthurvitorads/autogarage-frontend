import type { IClienteOrdemServico } from '@/interface/pages/OrdemServicoPage'
import type { IAdmVenda, TLinhaVenda } from '@/interface/tables'
import { apiPage, apiRequest } from '@/services/api.service'
import type { IManutVenda, TSaleCustomer } from '@/interface/pages/VendaPage'

export function getSaleCustomers() {
  return apiRequest<
    Array<IClienteOrdemServico & { ca_cpf: string | null; ca_cnpj: string | null }>
  >('/faturamento/clientes/param')
}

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
  periodo?: { inicio: string; fim: string } | null,
) {
  return apiPage<TLinhaVenda>('/faturamento/vendas/view', page, limit, search, {
    ...periodo,
    ...(status ? { ca_status: status } : {}),
  })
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

export function cancelarVenda(cn_venda: string) {
  return apiRequest<null>('/faturamento/vendas/cancelar/manut', { cn_venda })
}

export function estornarVenda(cn_venda: string) {
  return apiRequest<IAdmVenda>('/faturamento/vendas/estornar/manut', { cn_venda })
}

export const statusVenda = [
  { value: 'ABERTA', label: 'Aberta', severity: 'info' },
  { value: 'CANCELADA', label: 'Cancelada', severity: 'danger' },
  { value: 'FATURADA', label: 'Faturada', severity: 'success' },
] as const

export function getResumoVendas(periodo: { inicio: string; fim: string }) {
  return apiRequest<{
    contagens: Partial<Record<IAdmVenda['ca_status'], number>>
    meses: { mes: string; total: number; produtos: number; servicos: number }[]
  }>('/faturamento/vendas/resumo/view', periodo)
}
