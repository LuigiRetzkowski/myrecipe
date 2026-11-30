// One-off cleanup of legacy data:
// - Ingredient.rawInput: strip trailing nutrition annotations like ", 249,9 Kcal"
// - ShoppingListItem.rawInput: same
// - ShoppingListItem.quantity / unit: parse leading number+unit when null
//
// Run with:
//   node --env-file=.env scripts/backfill-data.mjs

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Mirror of lib/utils.ts so this script has zero TS-build dependency.
const TRAILING_NUTRITION = /[\s,\-–—(]+\d+(?:[.,]\d+)?\s*(?:kcal|kal|kalorien|calories|cal)\b\.?\)?\s*$/i
function stripTrailingNutrition(text) {
  let prev = text
  let next = prev.replace(TRAILING_NUTRITION, '').trim()
  while (next !== prev) {
    prev = next
    next = prev.replace(TRAILING_NUTRITION, '').trim()
  }
  return next
}

function parseQuantityToken(input) {
  if (!input) return null
  const m = input.trim().match(/^([\d]+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)\s*([a-zA-ZäöüÄÖÜß]+)?(?=\s|$)/)
  if (!m) return null
  let value
  if (m[1].includes('/')) {
    const [a, b] = m[1].split('/').map((s) => parseFloat(s.trim().replace(',', '.')))
    if (!a || !b) return null
    value = a / b
  } else {
    value = parseFloat(m[1].replace(',', '.'))
  }
  if (Number.isNaN(value)) return null
  return { value, unit: m[2] ?? null }
}

async function backfillIngredients() {
  const ings = await prisma.ingredient.findMany({ select: { id: true, rawInput: true } })
  let cleaned = 0
  for (const ing of ings) {
    const next = stripTrailingNutrition(ing.rawInput)
    if (next !== ing.rawInput) {
      await prisma.ingredient.update({ where: { id: ing.id }, data: { rawInput: next } })
      cleaned += 1
    }
  }
  return { total: ings.length, cleaned }
}

async function backfillShoppingItems() {
  const items = await prisma.shoppingListItem.findMany()
  let updated = 0
  for (const it of items) {
    const cleanedRaw = stripTrailingNutrition(it.rawInput)
    const parsed = parseQuantityToken(cleanedRaw)
    const data = {}
    if (cleanedRaw !== it.rawInput) data.rawInput = cleanedRaw
    if (it.quantity == null && parsed?.value != null) data.quantity = parsed.value
    if ((it.unit == null || it.unit === '') && parsed?.unit) data.unit = parsed.unit
    if (Object.keys(data).length > 0) {
      await prisma.shoppingListItem.update({ where: { id: it.id }, data })
      updated += 1
    }
  }
  return { total: items.length, updated }
}

const ingResult = await backfillIngredients()
const shopResult = await backfillShoppingItems()

console.log(`Ingredients: scanned ${ingResult.total}, cleaned ${ingResult.cleaned}`)
console.log(`ShoppingListItems: scanned ${shopResult.total}, updated ${shopResult.updated}`)

await prisma.$disconnect()
