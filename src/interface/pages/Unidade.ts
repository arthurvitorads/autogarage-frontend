export interface IFormUnidade {
  an_descr: string
  ca_sigla: string
  bo_padrao: boolean
}

export interface IManutUnidade extends IFormUnidade {
  cn_unidade?: number
}

export interface ICadUnidade extends IFormUnidade {
  cn_unidade: number
}
