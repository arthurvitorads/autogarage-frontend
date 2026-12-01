export function isQuantidadeValida(value: number | null): value is number {
  return (
    value !== null &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 999_999_999.999 &&
    Math.abs(value * 1000 - Math.round(value * 1000)) < 0.000001
  )
}

export function getStockStatus(quantity: number, minimum: number) {
  if (quantity <= 0) return { severity: 'danger', label: 'Sem estoque' } as const
  if (quantity < minimum) return { severity: 'danger', label: 'Abaixo do mínimo' } as const
  if (minimum > 0 && Math.round(quantity * 1000) * 5 <= Math.round(minimum * 1000) * 6)
    return { severity: 'warn', label: 'No mínimo ou próximo dele' } as const

  return { severity: 'success', label: 'Estoque dentro do esperado' } as const
}
