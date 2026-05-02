import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const UpdateUserSchema = z.object({
  displayName: z.string().optional().nullable(),
  preferredUnits: z.enum(['metric', 'imperial']).optional(),
  preferredLanguage: z.enum(['en', 'de']).optional(),
  importLanguage: z.enum(['original', 'profile']).optional(),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  return NextResponse.json(dbUser)
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = UpdateUserSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const updated = await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email!, ...parsed.data },
    update: parsed.data,
  })

  return NextResponse.json(updated)
}
