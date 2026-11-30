import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { z } from 'zod'

const UpdateUserSchema = z.object({
  displayName: z.string().trim().max(50).optional().nullable(),
  preferredUnits: z.enum(['metric', 'imperial']).optional(),
  preferredLanguage: z.enum(['en', 'de']).optional(),
  importLanguage: z.enum(['original', 'profile']).optional(),
  shoppingGroupBy: z.enum(['ingredient', 'recipe']).optional(),
  showCustomTags: z.boolean().optional(),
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

  try {
    const updated = await prisma.user.upsert({
      where: { id: user.id },
      create: { id: user.id, email: user.email!, ...parsed.data },
      update: parsed.data,
    })
    return NextResponse.json(updated)
  } catch (err) {
    // P2002 = Prisma unique-constraint violation. Most likely cause here is
    // a displayName collision; surface that as a 409 with a clear field hint.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const target = (err.meta?.target as string[] | undefined) ?? []
      if (target.includes('displayName')) {
        return NextResponse.json(
          { error: 'displayNameTaken', field: 'displayName' },
          { status: 409 }
        )
      }
      return NextResponse.json({ error: 'unique constraint violated', target }, { status: 409 })
    }
    throw err
  }
}
