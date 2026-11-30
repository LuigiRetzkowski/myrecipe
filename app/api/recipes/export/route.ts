import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { recipesToBulkExport } from '@/lib/recipeExport'

// GET /api/recipes/export — returns every recipe owned by the current user as
// a single versioned JSON document. Sets Content-Disposition so the browser
// triggers a download instead of rendering it.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const recipes = await prisma.recipe.findMany({
    where: { userId: user.id },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: { select: { name: true } } } },
      photos: { orderBy: { sortOrder: 'asc' }, select: { url: true, sortOrder: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  const payload = recipesToBulkExport(recipes)
  const date = new Date().toISOString().slice(0, 10)
  const filename = `myrecipe-backup-${date}.json`

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
