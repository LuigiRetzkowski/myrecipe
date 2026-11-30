import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { deleteRecipeById } from '@/lib/recipeDelete'
import { z } from 'zod'

const UpdateRecipeSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  servings: z.number().int().min(1).optional(),
  prepTimeMins: z.number().int().optional().nullable(),
  cookTimeMins: z.number().int().optional().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().nullable(),
  instructions: z.string().optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
  sourceType: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  photoPath: z.string().optional().nullable(),
  isPublic: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
})

async function getAuthorizedRecipe(id: string, userId: string) {
  return prisma.recipe.findFirst({ where: { id, userId } })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const recipe = await prisma.recipe.findFirst({
    where: { id, userId: user.id },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: true } },
    },
  })

  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(recipe)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const existing = await getAuthorizedRecipe(id, user.id)
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json()
  const parsed = UpdateRecipeSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { tags, ...data } = parsed.data

  const recipe = await prisma.recipe.update({
    where: { id },
    data: {
      ...data,
      ...(tags !== undefined ? {
        recipeTags: {
          deleteMany: {},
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
      } : {}),
    },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: true } },
    },
  })

  return NextResponse.json(recipe)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const existing = await getAuthorizedRecipe(id, user.id)
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await deleteRecipeById(supabase, id)
  return NextResponse.json({ success: true })
}
