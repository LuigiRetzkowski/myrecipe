import { describe, it, expect } from 'vitest'
import { parseNutritionResponse, parseBatchNutritionResponse } from '@/lib/nutritionix'

// Shape of a real response: a few lines of reasoning, then the JSON line.
const REASONED = `**Step 1:** 50g stated directly.
**Step 2:** light cheese ~250 kcal/100g.

{"foodName":"Light cheese","calories":125,"proteinG":15,"carbsG":1,"fatG":6.55}`

describe('parseNutritionResponse', () => {
  it('extracts the JSON line after the reasoning and rounds to one decimal', () => {
    expect(parseNutritionResponse(REASONED, '50g Käse light')).toEqual({
      foodName: 'Light cheese',
      caloriesTotal: 125,
      proteinG: 15,
      carbsG: 1,
      fatG: 6.6,
    })
  })

  it('uses the LAST JSON object when the reasoning contains an earlier one', () => {
    const text = `Example format: {"foodName":"x","calories":1,"proteinG":1,"carbsG":1,"fatG":1}
Now the real answer:
{"foodName":"Eggs","calories":143,"proteinG":12.6,"carbsG":0.7,"fatG":9.5}`
    expect(parseNutritionResponse(text, '2 Eier')?.caloriesTotal).toBe(143)
  })

  it('returns null when the output was cut off before the JSON line', () => {
    // This is what the 400-token cap produced for lines with alternatives.
    const truncated = `**Step 1: Identify food**
Parmesan or light cheese — I'll use a blend. Parmesan is ~430 kcal/100g, but
"light" cheese is typically ~250 kcal/100g. Actually, let me be more precise:`
    expect(parseNutritionResponse(truncated, '50g Parmesan oder Käse light')).toBeNull()
  })

  it('returns null for a zero result (no amount given)', () => {
    const zero = '{"foodName":"Olives (sliced)","calories":0,"proteinG":0,"carbsG":0,"fatG":0}'
    expect(parseNutritionResponse(zero, 'Oliven (geschnitten)')).toBeNull()
  })

  it('keeps a result whose calories are 0 but protein is not', () => {
    const text = '{"foodName":"Protein water","calories":0,"proteinG":5,"carbsG":0,"fatG":0}'
    expect(parseNutritionResponse(text, '500 ml protein water')?.proteinG).toBe(5)
  })

  it('returns null for malformed JSON instead of throwing', () => {
    expect(parseNutritionResponse('{"foodName":"x","calories":12,', 'x')).toBeNull()
    expect(parseNutritionResponse('', 'x')).toBeNull()
  })

  it('falls back to the raw input when foodName is missing', () => {
    const text = '{"calories":90,"proteinG":1,"carbsG":20,"fatG":0.5}'
    expect(parseNutritionResponse(text, '1 Apfel')?.foodName).toBe('1 Apfel')
  })
})


describe('parseBatchNutritionResponse', () => {
  const inputs = ['750 g Rinderhack', '2 EL Olivenöl', 'Oliven']

  it('maps entries back to their ingredient index', () => {
    const text = `1. 750 g beef ≈ 1875 kcal\n<json>[{"i":1,"foodName":"ground beef","calories":1875,"proteinG":150,"carbsG":0,"fatG":140},{"i":2,"foodName":"olive oil","calories":238.66,"proteinG":0,"carbsG":0,"fatG":27}]</json>`
    const r = parseBatchNutritionResponse(text, inputs)
    expect(r).toHaveLength(2)
    expect(r[0]).toMatchObject({ index: 0, foodName: 'ground beef', caloriesTotal: 1875 })
    expect(r[1]).toMatchObject({ index: 1, caloriesTotal: 238.7 })
  })

  it('drops zero entries and out-of-range indices', () => {
    const text = '<json>[{"i":3,"calories":0,"proteinG":0},{"i":9,"calories":100,"proteinG":1}]</json>'
    expect(parseBatchNutritionResponse(text, inputs)).toEqual([])
  })

  it('returns nothing without a json block or with broken json', () => {
    expect(parseBatchNutritionResponse('no data', inputs)).toEqual([])
    expect(parseBatchNutritionResponse('<json>[{"i":1,</json>', inputs)).toEqual([])
  })
})
