import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

// POST /api/recipes/[id]/fork — clone a public recipe into a new Recipe owned
// by the current user. Copies title/description/timing/tags/ingredients.
// Skips: photos (Storage objects belong to the source owner — copying URL refs
// would create cross-account fragility), comments, ratings.
//
// The fork starts as `isPublic: false` so the new owner can decide whether to
// expose it later. The bookmark on the source recipe is removed since the
// user now has their own copy.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: sourceId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const source = await prisma.recipe.findFirst({
    where: { id: sourceId, OR: [{ isPublic: true }, { userId: user.id }] },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: true } },
    },
  })
  if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Don't fork your own recipe — caller should hit the regular edit endpoint.
  if (source.userId === user.id) {
    return NextResponse.json({ error: 'Already yours', recipeId: source.id }, { status: 400 })
  }

  // Make sure the user row exists (matches the existing recipe-create flow).
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  const fork = await prisma.recipe.create({
    data: {
      userId: user.id,
      title: source.title,
      description: source.description,
      servings: source.servings,
      prepTimeMins: source.prepTimeMins,
      cookTimeMins: source.cookTimeMins,
      difficulty: source.difficulty,
      sourceUrl: source.sourceUrl,
      sourceType: source.sourceType,
      instructions: source.instructions,
      isPublic: false, // forks default to private; owner can flip later
      ingredients: {
        create: source.ingredients.map((ing) => ({
          rawInput: ing.rawInput,
          sortOrder: ing.sortOrder,
          unit: ing.unit,
          caloriesPerServing: ing.caloriesPerServing,
          proteinG: ing.proteinG,
          carbsG: ing.carbsG,
          fatG: ing.fatG,
        })),
      },
      recipeTags: {
        create: await Promise.all(
          source.recipeTags.map(async (rt) => {
            const tag = await prisma.tag.upsert({
              where: { name: rt.tag.name },
              create: { name: rt.tag.name },
              update: {},
            })
            return { tagId: tag.id }
          })
        ),
      },
    },
  })

  // The bookmark on the source becomes redundant — the user now owns a copy.
  await prisma.savedRecipe.deleteMany({ where: { userId: user.id, recipeId: sourceId } })

  return NextResponse.json({ recipeId: fork.id }, { status: 201 })
}
