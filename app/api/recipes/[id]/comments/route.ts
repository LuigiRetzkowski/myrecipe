import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Hard cap so a single comment can't be a wall of text. Adjust if needed.
const BodySchema = z.object({ body: z.string().trim().min(1).max(2000) })

async function checkVisible(recipeId: string, userId: string) {
  return prisma.recipe.findFirst({
    where: { id: recipeId, OR: [{ isPublic: true }, { userId } ] },
    select: { id: true },
  })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const visible = await checkVisible(recipeId, user.id)
  if (!visible) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const comments = await prisma.comment.findMany({
    where: { recipeId },
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, displayName: true, email: true } } },
  })
  return NextResponse.json(comments)
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const visible = await checkVisible(recipeId, user.id)
  if (!visible) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = BodySchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  // Ensure a User row exists (new Supabase auth users don't have one until
  // their first write).
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  const comment = await prisma.comment.create({
    data: { recipeId, userId: user.id, body: parsed.data.body },
    include: { user: { select: { id: true, displayName: true, email: true } } },
  })
  return NextResponse.json(comment, { status: 201 })
}
