export type UnitSystem = 'metric' | 'imperial'

// Volume conversions to ml
const VOLUME_TO_ML: Record<string, number> = {
  cup: 240,
  cups: 240,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  'fl oz': 30,
  'fluid ounce': 30,
  'fluid ounces': 30,
  ml: 1,
  milliliter: 1,
  milliliters: 1,
  l: 1000,
  liter: 1000,
  liters: 1000,
}

// Weight conversions to grams
const WEIGHT_TO_G: Record<string, number> = {
  oz: 28.35,
  ounce: 28.35,
  ounces: 28.35,
  lb: 453.59,
  lbs: 453.59,
  pound: 453.59,
  pounds: 453.59,
  g: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  kilogram: 1000,
  kilograms: 1000,
}

export function convertUnit(
  quantity: number,
  unit: string,
  targetSystem: UnitSystem
): { quantity: number; unit: string } {
  const unitLower = unit.toLowerCase().trim()

  if (targetSystem === 'metric') {
    // Imperial → metric
    if (WEIGHT_TO_G[unitLower]) {
      const grams = quantity * WEIGHT_TO_G[unitLower]
      return grams >= 1000
        ? { quantity: Math.round((grams / 1000) * 100) / 100, unit: 'kg' }
        : { quantity: Math.round(grams * 10) / 10, unit: 'g' }
    }
    if (VOLUME_TO_ML[unitLower]) {
      const ml = quantity * VOLUME_TO_ML[unitLower]
      return ml >= 1000
        ? { quantity: Math.round((ml / 1000) * 100) / 100, unit: 'L' }
        : { quantity: Math.round(ml * 10) / 10, unit: 'ml' }
    }
  } else {
    // Metric → imperial
    if (unitLower === 'g' || unitLower === 'gram' || unitLower === 'grams') {
      return quantity >= 454
        ? { quantity: Math.round((quantity / 453.59) * 100) / 100, unit: 'lb' }
        : { quantity: Math.round((quantity / 28.35) * 10) / 10, unit: 'oz' }
    }
    if (unitLower === 'kg' || unitLower === 'kilogram' || unitLower === 'kilograms') {
      return { quantity: Math.round(quantity * 2.205 * 100) / 100, unit: 'lb' }
    }
    if (unitLower === 'ml' || unitLower === 'milliliter' || unitLower === 'milliliters') {
      if (quantity >= 240) {
        return { quantity: Math.round((quantity / 240) * 100) / 100, unit: 'cup' }
      }
      if (quantity >= 15) {
        return { quantity: Math.round((quantity / 15) * 10) / 10, unit: 'tbsp' }
      }
      return { quantity: Math.round((quantity / 5) * 10) / 10, unit: 'tsp' }
    }
    if (unitLower === 'l' || unitLower === 'liter' || unitLower === 'liters') {
      return { quantity: Math.round((quantity * 1000) / 240 * 100) / 100, unit: 'cup' }
    }
  }

  // Unit not recognized — return as-is
  return { quantity, unit }
}

export function formatTemperature(celsius: number, system: UnitSystem): string {
  if (system === 'imperial') {
    return `${Math.round(celsius * 9 / 5 + 32)}°F`
  }
  return `${celsius}°C`
}

export function scaleIngredient(
  rawInput: string,
  originalServings: number,
  newServings: number
): string {
  // Scale numbers in the ingredient string by the servings ratio
  const ratio = newServings / originalServings
  return rawInput.replace(/(\d+\.?\d*)/g, (match) => {
    const scaled = parseFloat(match) * ratio
    return scaled % 1 === 0 ? scaled.toString() : scaled.toFixed(1)
  })
}
