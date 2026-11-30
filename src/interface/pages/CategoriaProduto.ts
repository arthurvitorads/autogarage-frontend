export interface IFormCategoriaProduto {
  an_descr: string
}

export interface IManutCategoriaProduto extends IFormCategoriaProduto {
  cn_categ_prod?: number
}

export interface ICadCategoriaProduto extends IFormCategoriaProduto {
  cn_categ_prod: number
}
