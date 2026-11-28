export interface IFormCategoriaServico {
  an_descr: string
}

export interface IManutCategoriaServico extends IFormCategoriaServico {
  cn_categ_serv?: number
}

export interface ICadCategoriaServico extends IFormCategoriaServico {
  cn_categ_serv: number
  dt_inc: string
  dt_alt: string
}
