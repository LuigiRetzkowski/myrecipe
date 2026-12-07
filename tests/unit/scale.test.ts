import { describe, it, expect } from 'vitest'
import { parseAmount, formatAmount, scaleQuantityLabel } from '@/lib/scale'

describe('parseAmount', () => {
  it('parses common forms', () => {
    expect(parseAmount('2')).toBe(2)
    expect(parseAmount('1,5')).toBe(1.5)
    expect(parseAmount('1.5')).toBe(1.5)
    expect(parseAmount('1/2')).toBe(0.5)
    expect(parseAmount('½')).toBe(0.5)
    expect(parseAmount('1 1/2')).toBe(1.5)
    expect(parseAmount('1½')).toBe(1.5)
    expect(parseAmount('abc')).toBeNull()
  })
})

describe('formatAmount', () => {
  it('uses fractions for small amounts', () => {
    expect(formatAmount(0.5)).toBe('½')
    expect(formatAmount(1.25)).toBe('1¼')
    expect(formatAmount(3)).toBe('3')
  })
  it('rounds grams to 5 and big amounts to whole numbers', () => {
    expect(formatAmount(937.5, 'g')).toBe('940')
    expect(formatAmount(1875, 'g')).toBe('1880')
    expect(formatAmount(12.4, 'EL')).toBe('12')
  })
})

describe('scaleQuantityLabel', () => {
  it('scales amounts with units', () => {
    expect(scaleQuantityLabel('750 g', 0.5)).toBe('375 g')
    expect(scaleQuantityLabel('750g', 2)).toBe('1500g')
    expect(scaleQuantityLabel('3 EL', 0.5)).toBe('1½ EL')
    expect(scaleQuantityLabel('1/2 TL', 2)).toBe('1 TL')
    expect(scaleQuantityLabel('½', 3)).toBe('1½')
  })
  it('scales ranges', () => {
    expect(scaleQuantityLabel('2-3 Stück', 2)).toBe('4-6 Stück')
  })
  it('leaves labels without a number alone', () => {
    expect(scaleQuantityLabel('Prise', 2)).toBe('Prise')
    expect(scaleQuantityLabel('', 2)).toBe('')
  })
  it('is a no-op at factor 1', () => {
    expect(scaleQuantityLabel('3 EL', 1)).toBe('3 EL')
  })
})
