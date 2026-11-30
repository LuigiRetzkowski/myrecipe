import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

// GET /api/users/search?q=… — autocomplete for the library search bar.
// Returns up to 10 users whose displayName matches (case-insensitive substring).
// Users without a displayName are excluded — no point suggesting "anonymous".
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const q = req.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 1) return NextResponse.json([])

  const users = await prisma.user.findMany({
    where: {
      displayName: { contains: q, mode: 'insensitive' },
    },
    select: { id: true, displayName: true },
    take: 10,
    orderBy: { displayName: 'asc' },
  })
  return NextResponse.json(users)
}
