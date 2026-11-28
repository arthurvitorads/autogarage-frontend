import type { IAdmOrdemServico, IAdmVenda } from '@/interface/tables'
import type { IFormVenda, IFormItemVenda } from '@/interface/pages/VendaPage'

export class SaleModel {
  static createForm(order?: IAdmOrdemServico | null, sale?: IAdmVenda | null): IFormVenda {
    return {
      cn_pessoa: sale?.cn_pessoa ?? order?.cn_pessoa ?? null,
      cn_ordem: sale?.cn_ordem ?? order?.cn_ordem ?? null,
      an_obs: sale?.an_obs ?? '',
      ca_chave_requisicao: crypto.randomUUID(),
      vl_desconto_prod: sale?.vl_desconto_prod ?? 0,
      vl_acrescimo_prod: sale?.vl_acrescimo_prod ?? 0,
      vl_desconto_serv: sale?.vl_desconto_serv ?? 0,
      vl_acrescimo_serv: sale?.vl_acrescimo_serv ?? 0,
      itens:
        sale?.itens.map((item) => ({ ...item })) ??
        order?.itens.map((item) => ({
          ca_tipo: item.ca_tipo === 'PRODUTO' ? 'PROD' : 'SERV',
          cn_produto: item.ca_tipo === 'PRODUTO' ? Number(item.cn_produto) : null,
          cn_servico: item.ca_tipo === 'SERVICO' ? Number(item.cn_servico) : null,
          qt_quantidade: item.qt_quantidade,
          vl_unitario: item.vl_unitario,
          vl_total: item.vl_total,
          an_descr: item.an_descr,
        })) ??
        [],
    }
  }

  static createItem(): IFormItemVenda {
    return {
      ca_tipo: 'PROD',
      cn_produto: null,
      cn_servico: null,
      qt_quantidade: 1,
      vl_unitario: 0,
    }
  }
}
