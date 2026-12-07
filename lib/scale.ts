// Scales ingredient amounts when the reader changes the number of servings.
// Pure string/number math, no API involved.

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125,
}

// Parses one number token: "2", "1,5", "1.5", "1/2", "½", "1 1/2", "1½".
export function parseAmount(token: string): number | null {
  const s = token.trim()
  if (!s) return null
  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3])
  m = s.match(/^(\d+)\/(\d+)$/)
  if (m) return Number(m[2]) === 0 ? null : Number(m[1]) / Number(m[2])
  m = s.match(/^(\d*)\s*([½¼¾⅓⅔⅛])$/)
  if (m) return (m[1] ? Number(m[1]) : 0) + UNICODE_FRACTIONS[m[2]]
  m = s.match(/^\d+(?:[.,]\d+)?$/)
  if (m) return Number(s.replace(',', '.'))
  return null
}

const FINE_UNITS = /^(g|gramm|ml|kcal)$/i

// Formats an amount the way a cook would write it: halves and quarters as
// fraction characters for small amounts, whole numbers above 10, and grams or
// millilitres rounded to 5 (10 above a kilo) so "937,5 g" becomes "940 g".
export function formatAmount(value: number, unit?: string | null): string {
  if (!isFinite(value) || value <= 0) return '0'
  if (unit && FINE_UNITS.test(unit) && value >= 50) {
    const step = value >= 1000 ? 10 : 5
    return String(Math.round(value / step) * step)
  }
  if (value >= 10) return String(Math.round(value))
  const quarters = Math.round(value * 4)
  if (quarters === 0) return String(Math.round(value * 10) / 10).replace('.', ',')
  const whole = Math.floor(quarters / 4)
  const frac = ['', '¼', '½', '¾'][quarters % 4]
  if (!whole) return frac
  return `${whole}${frac}`
}

// Scales a quantity label such as "750 g", "3 EL", "1/2 TL", "2-3 Stück".
// Returns the label unchanged when there is no leading number or factor is 1.
export function scaleQuantityLabel(label: string, factor: number): string {
  if (!label || factor === 1 || !isFinite(factor) || factor <= 0) return label
  const N = '[\\d½¼¾⅓⅔⅛][\\d/.,½¼¾⅓⅔⅛]*(?:\\s+\\d+/\\d+)?'
  const m = label.match(new RegExp(`^\\s*(${N})(?:\\s*([-–])\\s*(${N}))?(.*)$`))
  if (!m) return label
  const first = parseAmount(m[1])
  if (first == null) return label
  const rest = m[4] ?? ''
  const unit = rest.trim().match(/^[a-zA-ZäöüÄÖÜß]+/)?.[0] ?? null
  const scaledFirst = formatAmount(first * factor, unit)
  if (m[3] != null) {
    const second = parseAmount(m[3])
    if (second == null) return label
    return `${scaledFirst}${m[2]}${formatAmount(second * factor, unit)}${rest}`
  }
  return `${scaledFirst}${rest}`
}
