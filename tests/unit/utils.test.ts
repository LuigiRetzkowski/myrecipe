import { describe, it, expect } from 'vitest'
import {
  stripTrailingNutrition,
  parseQuantityToken,
  hasLeadingQuantity,
  splitIngredient,
  pluralizeUnit,
  isSpice,
  formatMacro,
  sumMacros,
} from '@/lib/utils'

describe('stripTrailingNutrition', () => {
  it('removes a trailing kcal annotation with a German decimal comma', () => {
    expect(stripTrailingNutrition('Kidneybohnen, 249,9 Kcal')).toBe('Kidneybohnen')
  })

  it('removes parenthesised and dash-separated annotations', () => {
    expect(stripTrailingNutrition('200 g Hähnchen (100 cal)')).toBe('200 g Hähnchen')
    expect(stripTrailingNutrition('1 Ei - 92 kcal')).toBe('1 Ei')
    expect(stripTrailingNutrition('Haferflocken 50g, 190 kcal.')).toBe('Haferflocken 50g')
  })

  it('strips repeatedly when several annotations are stacked', () => {
    expect(stripTrailingNutrition('Reis, 100 kcal, 200 kcal')).toBe('Reis')
  })

  it('leaves ordinary text and volume units alone', () => {
    expect(stripTrailingNutrition('Cola 500ml')).toBe('Cola 500ml')
    expect(stripTrailingNutrition('Oliven (geschnitten)')).toBe('Oliven (geschnitten)')
    expect(stripTrailingNutrition('')).toBe('')
  })
})

describe('parseQuantityToken', () => {
  it('parses integers, comma decimals and attached units', () => {
    expect(parseQuantityToken('250,5 g Mehl')).toEqual({ value: 250.5, unit: 'g' })
    expect(parseQuantityToken('200g Mehl')).toEqual({ value: 200, unit: 'g' })
    expect(parseQuantityToken('2 Eier')).toEqual({ value: 2, unit: 'Eier' })
  })

  it('parses simple fractions', () => {
    expect(parseQuantityToken('1/2 EL Öl')).toEqual({ value: 0.5, unit: 'EL' })
  })

  it('returns null when the line does not start with a number', () => {
    expect(parseQuantityToken('Oliven (geschnitten)')).toBeNull()
    expect(parseQuantityToken('')).toBeNull()
  })

  it('does not understand unicode fractions (pinned current behaviour)', () => {
    expect(parseQuantityToken('½ Zitrone')).toBeNull()
  })
})

describe('hasLeadingQuantity', () => {
  it('is true for lines starting with a digit or unicode fraction', () => {
    expect(hasLeadingQuantity('200 g Mehl')).toBe(true)
    expect(hasLeadingQuantity('½ Zitrone')).toBe(true)
    expect(hasLeadingQuantity('2-3 Tomaten')).toBe(true)
    expect(hasLeadingQuantity('  3 Eier')).toBe(true)
  })

  it('is false for lines without an amount', () => {
    expect(hasLeadingQuantity('Oliven (geschnitten)')).toBe(false)
    expect(hasLeadingQuantity('etwas Öl')).toBe(false)
    expect(hasLeadingQuantity('eine Handvoll Rucola')).toBe(false)
    expect(hasLeadingQuantity('')).toBe(false)
  })
})

describe('splitIngredient', () => {
  it('splits number + known unit from the name', () => {
    expect(splitIngredient('2 tbsp olive oil')).toEqual({ quantity: '2 tbsp', name: 'olive oil' })
    expect(splitIngredient('200 g Mehl')).toEqual({ quantity: '200 g', name: 'Mehl' })
    expect(splitIngredient('200g Mehl')).toEqual({ quantity: '200g', name: 'Mehl' })
    expect(splitIngredient('1 Stück Flammkuchenteig')).toEqual({ quantity: '1 Stück', name: 'Flammkuchenteig' })
    expect(splitIngredient('2 Dosen Tomaten')).toEqual({ quantity: '2 Dosen', name: 'Tomaten' })
    expect(splitIngredient('1/2 EL Öl')).toEqual({ quantity: '1/2 EL', name: 'Öl' })
    expect(splitIngredient('½ Zitrone')).toEqual({ quantity: '½', name: 'Zitrone' })
  })

  it('keeps the whole alternative in the name', () => {
    expect(splitIngredient('50g Parmesan oder Käse light')).toEqual({ quantity: '50g', name: 'Parmesan oder Käse light' })
  })

  it('matches units case-insensitively and accepts size words', () => {
    expect(splitIngredient('2 el Öl')).toEqual({ quantity: '2 el', name: 'Öl' })
    expect(splitIngredient('1 large onion')).toEqual({ quantity: '1 large', name: 'onion' })
  })

  it('returns an empty quantity when the line has no leading number', () => {
    expect(splitIngredient('Oliven (geschnitten)')).toEqual({ quantity: '', name: 'Oliven (geschnitten)' })
    expect(splitIngredient('Salz')).toEqual({ quantity: '', name: 'Salz' })
  })

  it('strips trailing nutrition before splitting', () => {
    expect(splitIngredient('Kidneybohnen, 249,9 Kcal')).toEqual({ quantity: '', name: 'Kidneybohnen' })
  })

  it('prefers an explicit foodName for the name', () => {
    expect(splitIngredient('200 g Mehl', 'Weizenmehl')).toEqual({ quantity: '200 g', name: 'Weizenmehl' })
  })

  it('does not parse ranges (pinned current behaviour)', () => {
    expect(splitIngredient('2-3 Tomaten')).toEqual({ quantity: '', name: '2-3 Tomaten' })
  })
})

describe('pluralizeUnit', () => {
  it('pluralises known German and English units', () => {
    expect(pluralizeUnit('Dose', 3)).toBe('Dosen')
    expect(pluralizeUnit('Packung', 2)).toBe('Packungen')
    expect(pluralizeUnit('can', 2)).toBe('cans')
  })

  it('normalises a plural back to singular for quantity 1', () => {
    expect(pluralizeUnit('Dosen', 1)).toBe('Dose')
    expect(pluralizeUnit('Dose', 1)).toBe('Dose')
    expect(pluralizeUnit('clove', 1)).toBe('clove')
  })

  it('keeps an already-plural unit plural', () => {
    expect(pluralizeUnit('Dosen', 2)).toBe('Dosen')
  })

  it('passes unknown units through unchanged', () => {
    expect(pluralizeUnit('g', 200)).toBe('g')
    expect(pluralizeUnit('EL', 2)).toBe('EL')
  })

  it('is case-sensitive for singular lookups (pinned current behaviour)', () => {
    expect(pluralizeUnit('dose', 3)).toBe('dose')
  })
})

describe('isSpice', () => {
  it('detects spices with and without a quantity', () => {
    expect(isSpice('Salz')).toBe(true)
    expect(isSpice('1 TL Salz')).toBe(true)
    expect(isSpice('Pfeffer')).toBe(true)
    expect(isSpice('1 Prise Muskat')).toBe(true)
  })

  it('matches multi-word entries and uses foodName when given', () => {
    expect(isSpice('1 tsp sea salt')).toBe(true)
    expect(isSpice('x', 'Sea Salt')).toBe(true)
  })

  it('matches only on word boundaries', () => {
    expect(isSpice('Salzkartoffeln')).toBe(false)
    expect(isSpice('2 Chilischoten')).toBe(false)
  })

  it('does not flag ordinary ingredients', () => {
    expect(isSpice('200 g Mehl')).toBe(false)
    expect(isSpice('2 Knoblauchzehen')).toBe(false)
    expect(isSpice('Oliven (geschnitten)')).toBe(false)
  })

  it('flags a dish whose name starts with a spice word (pinned current behaviour)', () => {
    expect(isSpice('Chili con Carne Gewürz')).toBe(true)
  })
})

describe('formatMacro', () => {
  it('formats to one decimal with a unit and a dash for missing values', () => {
    expect(formatMacro(12.34)).toBe('12.3g')
    expect(formatMacro(5, 'kcal')).toBe('5kcal')
    expect(formatMacro(null)).toBe('—')
    expect(formatMacro(undefined)).toBe('—')
  })
})

describe('sumMacros', () => {
  const ingredients = [
    { caloriesPerServing: 100, proteinG: 10, carbsG: 20, fatG: 5 },
    { caloriesPerServing: null, proteinG: null, carbsG: null, fatG: null },
    { caloriesPerServing: 50, proteinG: 2, carbsG: 4, fatG: 1 },
  ]

  it('sums per-serving values, skipping rows without nutrition', () => {
    expect(sumMacros(ingredients, 3).perServing).toEqual({ calories: 150, protein: 12, carbs: 24, fat: 6 })
  })

  it('multiplies by servings for the total', () => {
    expect(sumMacros(ingredients, 3).total).toEqual({ calories: 450, protein: 36, carbs: 72, fat: 18 })
  })

  it('rounds to one decimal', () => {
    const result = sumMacros([{ caloriesPerServing: 33.333, proteinG: 1.11, carbsG: 0, fatG: 0 }], 3)
    expect(result.perServing.calories).toBe(33.3)
    expect(result.total.calories).toBe(100)
    expect(result.perServing.protein).toBe(1.1)
  })

  it('returns zeros for an empty list', () => {
    expect(sumMacros([], 2)).toEqual({
      perServing: { calories: 0, protein: 0, carbs: 0, fat: 0 },
      total: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    })
  })
})
