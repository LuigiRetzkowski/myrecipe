import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Singular → plural map for countable units
const UNIT_PLURAL: Record<string, string> = {
  // German
  'Dose': 'Dosen',
  'Packung': 'Packungen',
  'Scheibe': 'Scheiben',
  'Zehe': 'Zehen',
  'Prise': 'Prisen',
  'Bund': 'Bünde',
  'Glas': 'Gläser',
  'Becher': 'Becher',
  'Flasche': 'Flaschen',
  'Tube': 'Tuben',
  'Blatt': 'Blätter',
  // English
  'can': 'cans',
  'slice': 'slices',
  'clove': 'cloves',
  'piece': 'pieces',
  'bunch': 'bunches',
  'sheet': 'sheets',
  'bottle': 'bottles',
  'packet': 'packets',
  'package': 'packages',
}
// Plural → singular (reverse map, for normalization)
const UNIT_SINGULAR: Record<string, string> = Object.fromEntries(
  Object.entries(UNIT_PLURAL).map(([s, p]) => [p.toLowerCase(), s])
)

export function pluralizeUnit(unit: string, quantity: number): string {
  if (quantity === 1) {
    // normalize plural back to singular if needed
    return UNIT_SINGULAR[unit.toLowerCase()] ?? unit
  }
  return UNIT_PLURAL[unit] ?? UNIT_PLURAL[UNIT_SINGULAR[unit.toLowerCase()] ?? ''] ?? unit
}

// Strips trailing nutrition annotations from an ingredient line, e.g.
// "Kidneybohnen, 249,9 Kcal" → "Kidneybohnen". Some recipe sources list
// per-ingredient calories inline; the AI imports preserve them in rawInput
// and they leak into the displayed name once foodName is cleared on save.
const TRAILING_NUTRITION = /[\s,\-–—(]+\d+(?:[.,]\d+)?\s*(?:kcal|kal|kalorien|calories|cal)\b\.?\)?\s*$/i
export function stripTrailingNutrition(text: string): string {
  let prev = text
  let next = prev.replace(TRAILING_NUTRITION, '').trim()
  while (next !== prev) {
    prev = next
    next = prev.replace(TRAILING_NUTRITION, '').trim()
  }
  return next
}

// Parses the leading "<number> [<unit>]" of a free-text ingredient line into
// { value, unit }. Handles German comma decimals ("250,5 g") and basic
// fractions ("1/2 EL"). Returns null when no leading number is found.
export function parseQuantityToken(input: string): { value: number; unit: string | null } | null {
  if (!input) return null
  const m = input.trim().match(/^([\d]+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)\s*([a-zA-ZäöüÄÖÜß]+)?(?=\s|$)/)
  if (!m) return null
  let value: number
  if (m[1].includes('/')) {
    const [a, b] = m[1].split('/').map((s) => parseFloat(s.trim().replace(',', '.')))
    if (!a || !b) return null
    value = a / b
  } else {
    value = parseFloat(m[1].replace(',', '.'))
  }
  if (isNaN(value)) return null
  return { value, unit: m[2] ?? null }
}

// True when the line starts with a number or fraction ("200 g Mehl", "½ Zitrone",
// "2-3 Tomaten"). Lines without one ("Oliven (geschnitten)", "etwas Öl") carry no
// usable amount, so the app lists them without nutrition instead of guessing one.
export function hasLeadingQuantity(rawInput: string): boolean {
  return /^\s*[\d½¼¾⅓⅔⅛]/.test(rawInput)
}

// Splits "2 tbsp olive oil" → { quantity: "2 tbsp", name: "olive oil" }
export function splitIngredient(rawInput: string, foodName?: string | null): { quantity: string; name: string } {
  const cleaned = stripTrailingNutrition(rawInput)
  const match = cleaned.match(/^([\d\s\/\.\,½¼¾⅓⅔⅛]+(?:\s*(?:g|kg|ml|l|oz|lb|lbs|tbsp|tsp|cup|cups|cl|dl|EL|TL|Gramm|Stück|Prise|Prisen|Scheibe|Scheiben|Dose|Dosen|Packung|Packungen|Zehe|Zehen|Bund|Bünde|Glas|Gläser|Becher|Flasche|Flaschen|Tube|Tuben|Blatt|Blätter|can|cans|piece|pieces|slice|slices|handful|pinch|bunch|clove|cloves|large|medium|small|x)\.?)?)\s+/i)
  if (match) {
    const quantity = match[1].trim()
    const name = foodName ?? cleaned.slice(match[0].length).trim()
    return { quantity, name }
  }
  return { quantity: '', name: foodName ?? cleaned }
}

const SPICE_WORDS = new Set([
  // English
  'salt','pepper','paprika','cumin','coriander','oregano','thyme','rosemary','basil',
  'bay leaf','bay leaves','cinnamon','nutmeg','chili','chilli','cayenne','turmeric',
  'ginger','garlic powder','onion powder','curry','cardamom','clove','cloves','allspice',
  'anise','star anise','fennel seed','fennel seeds','mustard seed','mustard seeds',
  'saffron','vanilla','dill','parsley','mint','marjoram','sage','tarragon','fenugreek',
  'caraway','celery seed','celery seeds','black pepper','white pepper','red pepper flakes',
  'chili flakes','chili powder','dried herbs','mixed herbs','italian seasoning','seasoning',
  'spice','spices','herb','herbs','seasalt','sea salt','kosher salt','black salt',
  // German
  'salz','pfeffer','paprikapulver','kreuzkümmel','koriander','oregano','thymian','rosmarin',
  'basilikum','lorbeer','lorbeerblatt','lorbeerblätter','zimt','muskat','muskatnuss',
  'chili','cayennepfeffer','kurkuma','ingwerpulver','knoblauchpulver','zwiebelpulver',
  'curry','kardamom','nelken','nelke','piment','anis','sternanis','fenchelsamen',
  'senfsamen','safran','vanille','dill','petersilie','minze','majoran','salbei',
  'estragon','bockshornklee','kümmel','selleriesamen','schwarzer pfeffer','weißer pfeffer',
  'chiliflocken','chilipulver','gewürz','gewürze','kräuter','meersalz','gewürzmischung',
])

export function isSpice(rawInput: string, foodName?: string | null): boolean {
  const text = (foodName ?? rawInput).toLowerCase()
  return Array.from(SPICE_WORDS).some((w) => {
    // match as whole word or at word boundary
    const re = new RegExp(`(^|\\s)${w}(\\s|$|,)`)
    return re.test(text)
  })
}

export function formatMacro(value: number | null | undefined, unit = 'g'): string {
  if (value == null) return '—'
  return `${Math.round(value * 10) / 10}${unit}`
}

export function sumMacros(ingredients: Array<{
  caloriesPerServing?: number | null
  proteinG?: number | null
  carbsG?: number | null
  fatG?: number | null
}>, servings: number) {
  const perServing = ingredients.reduce(
    (acc, ing) => ({
      calories: acc.calories + (ing.caloriesPerServing ?? 0),
      protein: acc.protein + (ing.proteinG ?? 0),
      carbs: acc.carbs + (ing.carbsG ?? 0),
      fat: acc.fat + (ing.fatG ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )

  return {
    perServing: {
      calories: Math.round(perServing.calories * 10) / 10,
      protein: Math.round(perServing.protein * 10) / 10,
      carbs: Math.round(perServing.carbs * 10) / 10,
      fat: Math.round(perServing.fat * 10) / 10,
    },
    total: {
      calories: Math.round(perServing.calories * servings * 10) / 10,
      protein: Math.round(perServing.protein * servings * 10) / 10,
      carbs: Math.round(perServing.carbs * servings * 10) / 10,
      fat: Math.round(perServing.fat * servings * 10) / 10,
    },
  }
}
