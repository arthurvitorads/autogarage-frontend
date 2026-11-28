<script setup lang="ts">
const valor = defineModel<number | null>({ required: true })
defineProps<{ invalid?: boolean; fluid?: boolean }>()
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function digitar(event: Event) {
  const input = event.target as HTMLInputElement
  const digitos = input.value
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 11)
  const numero = digitos ? Number(digitos) / 100 : null
  input.value = numero === null ? '' : moeda.format(numero)
  valor.value = numero
}

function selecionar(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) event.target.select()
}

function colar(event: ClipboardEvent) {
  const input = event.target as HTMLInputElement
  const texto = event.clipboardData?.getData('text').trim() ?? ''
  if (!/^R\$\s*\d|^\d/.test(texto)) return
  const decimal = texto.replace(/^R\$\s*/, '').replace(/\s/g, '')
  const formato = /^\d+(?:\.\d{3})*,\d{1,2}$/.test(decimal)
    ? decimal.replace(/\./g, '').replace(',', '.')
    : /^\d+[.]\d{1,2}$/.test(decimal)
      ? decimal
      : null
  if (formato === null) return
  event.preventDefault()
  const numero = Math.min(Number(formato), 999999999.99)
  valor.value = numero
  input.value = moeda.format(numero)
}
</script>

<template>
  <input
    type="text"
    inputmode="numeric"
    autocomplete="off"
    :value="valor === null ? '' : moeda.format(valor)"
    class="p-inputtext p-component text-right"
    :class="{ 'w-full': fluid, 'p-filled': valor !== null, 'p-invalid': invalid }"
    :aria-invalid="invalid || undefined"
    @input="digitar"
    @focus="selecionar"
    @paste="colar"
  />
</template>
