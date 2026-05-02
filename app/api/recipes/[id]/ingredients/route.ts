import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { splitIngredient } from '@/lib/utils'
import { z } from 'zod'

function extractUnit(rawInput: string): string | null {
  const { quantity } = splitIngredient(rawInput)
  const match = quantity.match(/[a-zA-ZäöüÄÖÜß½]+/)
  return match ? match[0] : null
}

const AddIngredientSchema = z.object({
  rawInput: z.string().min(1),
  sortOrder: z.number().int().optional().default(0),
})

// Single-ingredient add (used by IngredientInput via the + button in edit mode)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const recipe = await prisma.recipe.findFirst({ where: { id: recipeId, userId: user.id } })
  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json()
  const parsed = AddIngredientSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  // Nutrition must be provided by the client (already fetched in browser) — we never call Nutritionix here
  const ingredient = await prisma.ingredient.create({
    data: {
      recipeId,
      rawInput: parsed.data.rawInput,
      sortOrder: parsed.data.sortOrder,
      unit: extractUnit(parsed.data.rawInput),
      caloriesPerServing: body.caloriesPerServing ?? null,
      proteinG: body.proteinG ?? null,
      carbsG: body.carbsG ?? null,
      fatG: body.fatG ?? null,
      fiberG: body.fiberG ?? null,
      nutritionFetchedAt: body.caloriesPerServing != null ? new Date() : null,
    },
  })

  return NextResponse.json(ingredient, { status: 201 })
}

interface PutIngredient {
  dbId?: string
  rawInput: string
  sortOrder: number
  unit?: string | null
  caloriesPerServing?: number | null
  proteinG?: number | null
  carbsG?: number | null
  fatG?: number | null
}

// Bulk save — replaces all ingredients for a recipe
// IMPORTANT: never calls Nutritionix. The browser already fetched nutrition and sends it here.
// If caloriesPerServing is null (fetch was still in progress when user saved), it stores null.
// The user can save again once the kcal appear in the form.
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const recipe = await prisma.recipe.findFirst({ where: { id: recipeId, userId: user.id } })
  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body: PutIngredient[] = await req.json()

  // Load existing ingredients for matching — preserve nutrition for unchanged rows
  const existing = await prisma.ingredient.findMany({ where: { recipeId } })
  const existingById = new Map(existing.map((e) => [e.id, e]))
  const existingByRaw = new Map(existing.map((e) => [e.rawInput, e]))
  const keptIds = new Set<string>()

  const results = await Promise.all(
    body.map(async (ing, i) => {
      const unit = ing.unit ?? extractUnit(ing.rawInput)

      // Match by dbId first, then rawInput (fallback for recipes that never had IDs sent)
      const prev = (ing.dbId ? existingById.get(ing.dbId) : undefined) ?? existingByRaw.get(ing.rawInput)

      if (prev) {
        keptIds.add(prev.id)
        // Existing ingredient: keep all stored nutrition, only update structure
        // But if client sends new calories (ingredient was edited), use those
        const clientHasNutrition = ing.caloriesPerServing != null
        return prisma.ingredient.update({
          where: { id: prev.id },
          data: {
            rawInput: ing.rawInput,
            sortOrder: ing.sortOrder ?? i,
            unit,
            foodName: null, // always clear stale English foodName
            ...(clientHasNutrition ? {
              caloriesPerServing: ing.caloriesPerServing,
              proteinG: ing.proteinG ?? null,
              carbsG: ing.carbsG ?? null,
              fatG: ing.fatG ?? null,
              nutritionFetchedAt: new Date(),
            } : {}),
          },
        })
      }

      // New ingredient — save exactly what the client sends (no Nutritionix call)
      const created = await prisma.ingredient.create({
        data: {
          recipeId,
          rawInput: ing.rawInput,
          sortOrder: ing.sortOrder ?? i,
          unit,
          foodName: null,
          caloriesPerServing: ing.caloriesPerServing ?? null,
          proteinG: ing.proteinG ?? null,
          carbsG: ing.carbsG ?? null,
          fatG: ing.fatG ?? null,
          nutritionFetchedAt: ing.caloriesPerServing != null ? new Date() : null,
        },
      })
      keptIds.add(created.id)
      return created
    })
  )

  // Delete only rows the user explicitly removed
  const removedIds = existing.map((e) => e.id).filter((id) => !keptIds.has(id))
  if (removedIds.length > 0) {
    await prisma.ingredient.deleteMany({ where: { id: { in: removedIds } } })
  }

  return NextResponse.json(results)
}
