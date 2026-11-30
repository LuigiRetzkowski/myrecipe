import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { splitIngredient, parseQuantityToken } from '@/lib/utils'
import { categorize } from '@/lib/shoppingCategories'
import { z } from 'zod'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const items = await prisma.shoppingListItem.findMany({
    where: { userId: user.id },
    orderBy: [{ createdAt: 'desc' }],
  })
  return NextResponse.json(items)
}

const AddRecipeSchema = z.object({ recipeId: z.string().uuid() })

// Adds every non-spice ingredient of a recipe as a new batch.
// Re-adding the same recipe creates a new batch — items appear twice on the list.
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = AddRecipeSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const recipe = await prisma.recipe.findFirst({
    where: { id: parsed.data.recipeId, OR: [{ isPublic: true }, { userId: user.id }] },
    include: { ingredients: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Spices used to be filtered out here. They're now routed to the
  // "Oft bereits zuhause" / pantry_staples category instead, where the user
  // can quickly tick off what's already in stock.
  const ingredients = recipe.ingredients
  if (ingredients.length === 0) {
    return NextResponse.json({ batchId: null, count: 0, skipped: 'no ingredients' })
  }

  const batchId = randomUUID()
  await prisma.shoppingListItem.createMany({
    data: ingredients.map((ing) => {
      const parsed = splitIngredient(ing.rawInput)
      const foodName = (parsed.name || ing.rawInput).trim()
      const qty = parseQuantityToken(parsed.quantity)
      return {
        userId: user.id,
        batchId,
        recipeId: recipe.id,
        recipeTitle: recipe.title,
        rawInput: ing.rawInput,
        foodName,
        category: categorize(`${foodName} ${ing.rawInput}`),
        quantity: qty?.value ?? null,
        unit: qty?.unit ?? ing.unit ?? null,
      }
    }),
  })

  return NextResponse.json({ batchId, count: ingredients.length }, { status: 201 })
}

// Clear the entire list for the current user.
export async function DELETE() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const result = await prisma.shoppingListItem.deleteMany({ where: { userId: user.id } })
  return NextResponse.json({ deletedCount: result.count })
}
