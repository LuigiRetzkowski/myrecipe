import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { analyzeIngredient } from '@/lib/nutritionix'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { ingredient } = await req.json()
  if (!ingredient) return NextResponse.json({ error: 'ingredient is required' }, { status: 400 })

  const result = await analyzeIngredient(ingredient)
  if (!result) {
    return NextResponse.json({ error: 'Could not identify ingredient' }, { status: 422 })
  }

  return NextResponse.json(result)
}
