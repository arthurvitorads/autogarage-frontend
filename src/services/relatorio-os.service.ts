import { apiPage, apiRequest } from '@/services/api.service'
import type { IMarcaVeiculo, TServiceOrderStatus } from '@/interface/pages/OrdemServicoPage'

export interface ILinhaRelatorioOs {
  nm_numero: number
  ca_status: TServiceOrderStatus
  dt_entrada: string
  dt_previsao: string | null
  an_placa: string
  an_marca: string
  an_modelo: string
  an_cliente: string
}

interface IClienteRelatorio {
  cn_pessoa: string
  an_cliente: string
}

export function getParametrosRelatorioOs() {
  return apiRequest<{ clientes: IClienteRelatorio[]; marcas: IMarcaVeiculo[] }>(
    '/relatorios/ordensServico/param',
  )
}

export async function getRelatorioOs(filtros: Record<string, string | string[]>) {
  const limite = 100
  const consultar = (pagina: number) =>
    apiPage<ILinhaRelatorioOs>('/relatorios/ordensServico/view', pagina, limite, '', filtros)

  const primeira = await consultar(1)
  const ordens = [...primeira.dados]
  for (let pagina = 2; pagina <= primeira.pagination.totalPages; pagina++) {
    const { dados } = await consultar(pagina)
    ordens.push(...dados)
  }
  return ordens
}
