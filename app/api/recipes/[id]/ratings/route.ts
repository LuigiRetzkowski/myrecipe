import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Body: { value: 1..5 } sets/updates the current user's rating;
//       { value: null } clears it. Aggregates on Recipe are recomputed
// in the same transaction so reads never see a stale average.

const PutSchema = z.object({
  value: z.number().int().min(1).max(5).nullable(),
})

async function recomputeAndReturn(recipeId: string) {
  const agg = await prisma.rating.aggregate({
    where: { recipeId },
    _avg: { value: true },
    _count: { value: true },
  })
  await prisma.recipe.update({
    where: { id: recipeId },
    data: {
      ratingAvg: agg._avg.value ?? null,
      ratingCount: agg._count.value,
    },
  })
  return { ratingAvg: agg._avg.value ?? null, ratingCount: agg._count.value }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = PutSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  // Anyone logged in can rate any recipe they're allowed to see.
  const recipe = await prisma.recipe.findFirst({
    where: { id: recipeId, OR: [{ isPublic: true }, { userId: user.id }] },
    select: { id: true },
  })
  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (parsed.data.value == null) {
    await prisma.rating.deleteMany({ where: { recipeId, userId: user.id } })
  } else {
    // Ensure the user has a Prisma row before the FK reference. New auth
    // users don't get one until they first write something.
    await prisma.user.upsert({
      where: { id: user.id },
      create: { id: user.id, email: user.email! },
      update: {},
    })
    await prisma.rating.upsert({
      where: { recipeId_userId: { recipeId, userId: user.id } },
      create: { recipeId, userId: user.id, value: parsed.data.value },
      update: { value: parsed.data.value },
    })
  }

  const agg = await recomputeAndReturn(recipeId)
  return NextResponse.json({ value: parsed.data.value, ...agg })
}
