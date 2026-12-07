import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { analyzeIngredients } from '@/lib/nutritionix'
import { getAnthropicForUser, NO_API_KEY_MESSAGE, INVALID_API_KEY_MESSAGE } from '@/lib/anthropic'

export const maxDuration = 60

// Estimates nutrition for all given ingredients in one Claude call. Only runs
// when the user presses "Calculate nutrition" — never automatically.
const BodySchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(80),
})

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = BodySchema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return NextResponse.json({ error: 'ingredients are required' }, { status: 400 })

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { preferredLanguage: true } })
  const lang = dbUser?.preferredLanguage ?? 'de'

  const client = await getAnthropicForUser(user.id)
  if (!client) return NextResponse.json({ error: NO_API_KEY_MESSAGE[lang] ?? NO_API_KEY_MESSAGE.en }, { status: 400 })

  try {
    const results = await analyzeIngredients(parsed.data.ingredients, client)
    return NextResponse.json({ results })
  } catch (err) {
    const status = (err as { status?: number })?.status
    if (status === 401) {
      return NextResponse.json({ error: INVALID_API_KEY_MESSAGE[lang] ?? INVALID_API_KEY_MESSAGE.en }, { status: 400 })
    }
    console.error('Batch nutrition error:', err)
    return NextResponse.json({ error: 'Nutrition estimate failed — please try again.' }, { status: 502 })
  }
}
