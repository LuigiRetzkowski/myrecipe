import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

// POST /api/recipes/[id]/save — bookmark a recipe.
// DELETE /api/recipes/[id]/save — unbookmark.
//
// Bookmarking a recipe you own is a no-op (you already see it in your library);
// for simplicity we still allow it but it has no effect on visibility.

async function checkVisible(recipeId: string, userId: string) {
  return prisma.recipe.findFirst({
    where: { id: recipeId, OR: [{ isPublic: true }, { userId } ] },
    select: { id: true },
  })
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const visible = await checkVisible(recipeId, user.id)
  if (!visible) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Ensure the user has a Prisma row before referencing it via FK. New users
  // created through Supabase Auth don't get a User row until they perform
  // their first write (recipe-create / settings-PATCH / etc).
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  await prisma.savedRecipe.upsert({
    where: { userId_recipeId: { userId: user.id, recipeId } },
    create: { userId: user.id, recipeId },
    update: {},
  })
  return NextResponse.json({ saved: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await prisma.savedRecipe.deleteMany({ where: { userId: user.id, recipeId } })
  return NextResponse.json({ saved: false })
}
