const digit = (digits: string, weights: number[]) => {
  const rest = weights.reduce((sum, weight, i) => sum + weight * Number(digits[i]), 0) % 11
  return String(rest < 2 ? 0 : 11 - rest)
}
const CPF = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]
const CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]

/** Confere os dígitos de um CPF ou CNPJ escrito só com números. */
export function isDocument(digits: string) {
  const weights = digits.length === 11 ? CPF : digits.length === 14 ? CNPJ : null
  if (!weights || !/^\d+$/.test(digits) || /^(\d)\1+$/.test(digits)) return false
  const base = digits.slice(0, -2)
  const first = digit(base, weights.slice(1))
  return digits === base + first + digit(base + first, weights)
}

/** 000.000.000-00 ou 00.000.000/0000-00, conforme a pessoa digita. */
export function maskDocument(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 14)
  return d.length <= 11
    ? d.replace(/(\d{3})(?=\d)/, '$1.').replace(/(\.\d{3})(?=\d)/, '$1.').replace(/(\.\d{3}\.\d{3})(?=\d)/, '$1-')
    : d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d*)/, '$1.$2.$3/$4-$5').replace(/-$/, '')
}
