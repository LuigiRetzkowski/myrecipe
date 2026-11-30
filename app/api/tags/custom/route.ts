import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { PRESET_TAGS } from '@/types'

// Returns the distinct tag names this user has used on their own recipes,
// excluding the preset list. The recipe forms render these as one-click chips
// when `User.showCustomTags` is enabled.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const rows = await prisma.tag.findMany({
    where: { recipeTags: { some: { recipe: { userId: user.id } } } },
    select: { name: true },
    orderBy: { name: 'asc' },
  })
  const preset = new Set<string>(PRESET_TAGS)
  const custom = rows.map((r) => r.name).filter((n) => !preset.has(n))
  return NextResponse.json(custom)
}
