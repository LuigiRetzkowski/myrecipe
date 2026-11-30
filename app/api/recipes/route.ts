import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { deleteAllRecipesForUser } from '@/lib/recipeDelete'
import { z } from 'zod'

const CreateRecipeSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  servings: z.number().int().min(1).default(1),
  prepTimeMins: z.number().int().optional().nullable(),
  cookTimeMins: z.number().int().optional().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().nullable(),
  instructions: z.string().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
  sourceType: z.string().optional().nullable(),
  isPublic: z.boolean().optional(),
  tags: z.array(z.string()).optional().default([]),
})

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const tag = searchParams.get('tag')
  const search = searchParams.get('search')
  const sort = searchParams.get('sort') ?? 'newest'

  const recipes = await prisma.recipe.findMany({
    where: {
      userId: user.id,
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
      ...(tag ? { recipeTags: { some: { tag: { name: tag } } } } : {}),
    },
    include: {
      ingredients: {
        select: { caloriesPerServing: true, proteinG: true, carbsG: true, fatG: true },
      },
      recipeTags: { include: { tag: { select: { id: true, name: true } } } },
    },
    orderBy: sort === 'oldest' ? { createdAt: 'asc' }
      : sort === 'title' ? { title: 'asc' }
      : { createdAt: 'desc' },
  })

  return NextResponse.json(recipes)
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const parsed = CreateRecipeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { tags, ...data } = parsed.data

  // Ensure the user row exists
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  const recipe = await prisma.recipe.create({
    data: {
      ...data,
      userId: user.id,
      recipeTags: {
        create: await Promise.all(
          tags.map(async (name) => {
            const tag = await prisma.tag.upsert({
              where: { name: name.toLowerCase() },
              create: { name: name.toLowerCase() },
              update: {},
            })
            return { tagId: tag.id }
          })
        ),
      },
    },
    include: {
      ingredients: true,
      recipeTags: { include: { tag: true } },
    },
  })

  return NextResponse.json(recipe, { status: 201 })
}

// Bulk delete: removes every recipe owned by the current user, plus all
// associated Supabase Storage files. Cascade removes ingredients/photos/tags.
export async function DELETE() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const result = await deleteAllRecipesForUser(supabase, user.id)
  return NextResponse.json(result)
}
