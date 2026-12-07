import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkImage } from '@/lib/imageUpload'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

  const check = checkImage(file)
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 })
  const path = `${user.id}/${Date.now()}.${check.ext}`

  const { error } = await supabase.storage
    .from('recipe-photos')
    .upload(path, file, { contentType: check.contentType, upsert: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const { data: { publicUrl } } = supabase.storage
    .from('recipe-photos')
    .getPublicUrl(path)

  return NextResponse.json({ url: publicUrl, path })
}
