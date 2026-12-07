// Nutrition analysis via Claude — handles any language, any ingredient format
import Anthropic from '@anthropic-ai/sdk'


export interface NutritionResult {
  foodName: string
  caloriesTotal: number
  proteinG: number
  carbsG: number
  fatG: number
}

const NUTRITION_GUIDE = `Calculate total calories and macros for the given ingredient amount. Use realistic per-100g (or per-unit) reference values and scale to the amount given.

Sanity bounds — most foods fall in these ranges per 100g:
- Vegetables: 15-90 kcal
- Fruits: 30-90 kcal
- Cooked grains/pasta/rice: 100-160 kcal
- Bread/flatbread: 240-320 kcal
- Lean meat/poultry/fish raw: 100-200 kcal
- Fatty meat/sausage: 250-400 kcal
- Cheese: 250-400 kcal
- Nuts: 550-700 kcal
- Pure fats/oils: 800-900 kcal
- Tomato paste: 80-90 kcal

Per-piece weight defaults when quantity is given as Stück / piece / pcs (no grams stated):
- Egg: 50g
- Onion (Zwiebel): 110g — small ~80g, large ~150g
- Garlic clove (Knoblauchzehe): 4g
- Apple/orange/medium fruit: 150g
- Potato (medium): 150g
- Carrot (medium): 60g
- Tomato (medium): 120g
- Bell pepper (Paprika): 150g
- Sausage / Bratwurst / Mettwurst (single piece): 120g
- Frankfurter / hot dog: 50g
- Slice of bread: 30g
- Slice of cheese: 25g

Can / Dose defaults:
- Any "Dose" (regardless of size descriptor): 400g

Rules:
- For spices/herbs/salt with no quantity: assume 1 tsp or pinch (~1-3 kcal), NOT 100g
- If NO amount is given at all for anything other than a spice/herb/salt (e.g. "Oliven (geschnitten)"): do NOT assume an amount — return calories 0 and all macros 0
- If quantity is "Stück" / "piece" without weight: use the per-piece defaults above
- For compound foods (X mit Y / X with Y): estimate from the primary named component (X) (e.g. "Bohnen mit Suppengrün" → use beans), do NOT return 0
- ONLY return calories: 0 if the input is genuinely unparseable (random text, no food identifiable)
- ALWAYS sanity-check: if your per-100g rate exceeds 900, you've made a mistake — recalculate

`

// Returns TOTAL nutrition for the full ingredient amount (not per serving)
export async function analyzeIngredient(rawInput: string, client: Anthropic): Promise<NutritionResult | null> {
  try {
    const msg = await client.messages.create({
      model: NUTRITION_MODEL,
      // The model reasons step-by-step before the JSON line. Lines with
      // alternatives ("Parmesan oder Käse light") took ~400 tokens of reasoning
      // and got cut off before the JSON, which surfaced as "no macros".
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `${NUTRITION_GUIDE}Ingredient: "${rawInput}"

Think step-by-step: (1) identify food, (2) determine total grams (apply per-piece weights if pieces given), (3) per-100g calories, (4) total = (grams/100) × per-100g. Keep the reasoning to a few short lines.

Return ONLY this JSON on the final line:
{"foodName":"clean English name","calories":number,"proteinG":number,"carbsG":number,"fatG":number}`,
      }],
    })

    const text = msg.content[0].type === 'text' ? msg.content[0].text.trim() : ''
    if (msg.stop_reason === 'max_tokens') {
      console.warn('analyzeIngredient: output truncated at max_tokens for', rawInput)
    }
    return parseNutritionResponse(text, rawInput)
  } catch {
    return null
  }
}

// Pulls the model's final JSON line out of its reasoning text. Exported so the
// parsing rules can be unit-tested without calling the API.
// Returns null when no JSON object is present (e.g. output truncated), when it
// does not parse, or when the model reported nothing (calories and protein 0 —
// the "no amount given" case).
export function parseNutritionResponse(text: string, rawInput: string): NutritionResult | null {
  try {
    // Match the LAST JSON object in the response (after any reasoning)
    const matches = text.match(/\{[^{}]*"calories"[^{}]*\}/g)
    if (!matches || matches.length === 0) return null
    const data = JSON.parse(matches[matches.length - 1])
    if (!data.calories && !data.proteinG) return null

    return {
      foodName: data.foodName ?? rawInput,
      caloriesTotal: Math.round(data.calories * 10) / 10,
      proteinG: Math.round(data.proteinG * 10) / 10,
      carbsG: Math.round(data.carbsG * 10) / 10,
      fatG: Math.round(data.fatG * 10) / 10,
    }
  } catch {
    return null
  }
}

// Cheap model for nutrition: per-ingredient calorie estimates do not need
// Sonnet, and Haiku costs about a third as much.
export const NUTRITION_MODEL = 'claude-haiku-4-5'

export interface BatchNutritionResult extends NutritionResult {
  index: number
}

// Estimates nutrition for a whole ingredient list in ONE request instead of
// one request per ingredient. Returns one entry per ingredient that could be
// estimated; missing indices mean "no estimate" for that line.
export async function analyzeIngredients(rawInputs: string[], client: Anthropic): Promise<BatchNutritionResult[]> {
  if (rawInputs.length === 0) return []
  const list = rawInputs.map((r, i) => `${i + 1}. ${r}`).join('\n')
  const msg = await client.messages.create({
    model: NUTRITION_MODEL,
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: `${NUTRITION_GUIDE}Ingredients (each line is one ingredient with its full amount for the whole recipe):
${list}

For each ingredient, briefly work out total grams and calories (one short line each). Then output the result as a JSON array inside <json></json> tags, one object per ingredient, using the ingredient's number as "i":
<json>[{"i":1,"foodName":"clean English name","calories":number,"proteinG":number,"carbsG":number,"fatG":number}]</json>`,
    }],
  })
  if (msg.stop_reason === 'max_tokens') {
    console.warn('analyzeIngredients: output truncated at max_tokens')
  }
  const text = msg.content.map((c) => (c.type === 'text' ? c.text : '')).join('')
  return parseBatchNutritionResponse(text, rawInputs)
}

// Pulls the <json>[...]</json> block out of the batch response. Exported for
// unit tests. Entries without calories and protein are dropped (the
// "no amount given" case), as are indices outside the input list.
export function parseBatchNutritionResponse(text: string, rawInputs: string[]): BatchNutritionResult[] {
  const blocks = text.match(/<json>([\s\S]*?)<\/json>/g)
  if (!blocks) return []
  let items: unknown
  try {
    items = JSON.parse(blocks[blocks.length - 1].replace(/<\/?json>/g, ''))
  } catch {
    return []
  }
  if (!Array.isArray(items)) return []
  const results: BatchNutritionResult[] = []
  for (const item of items as Array<Record<string, unknown>>) {
    const index = Number(item?.i) - 1
    if (!Number.isInteger(index) || index < 0 || index >= rawInputs.length) continue
    const calories = Number(item.calories) || 0
    const proteinG = Number(item.proteinG) || 0
    if (!calories && !proteinG) continue
    const round = (v: unknown) => Math.round((Number(v) || 0) * 10) / 10
    results.push({
      index,
      foodName: typeof item.foodName === 'string' ? item.foodName : rawInputs[index],
      caloriesTotal: round(calories),
      proteinG: round(proteinG),
      carbsG: round(item.carbsG),
      fatG: round(item.fatG),
    })
  }
  return results
}
