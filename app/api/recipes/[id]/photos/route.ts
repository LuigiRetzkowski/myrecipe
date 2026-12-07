import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkImage } from '@/lib/imageUpload'
import { prisma } from '@/lib/prisma'

// POST: upload one or more photos for a recipe
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const recipe = await prisma.recipe.findFirst({ where: { id: recipeId, userId: user.id } })
  if (!recipe) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const formData = await req.formData()
  const files = formData.getAll('files') as File[]
  if (!files.length) return NextResponse.json({ error: 'No files provided' }, { status: 400 })
  if (files.length > 20) return NextResponse.json({ error: 'Maximal 20 Fotos auf einmal.' }, { status: 400 })
  const checks = files.map(checkImage)
  const bad = checks.find((c) => !c.ok)
  if (bad && !bad.ok) return NextResponse.json({ error: bad.error }, { status: 400 })

  const existingCount = await prisma.recipePhoto.count({ where: { recipeId } })

  const uploaded = await Promise.all(
    files.map(async (file, i) => {
      const check = checks[i] as { ok: true; ext: string; contentType: string }
      const path = `${user.id}/${recipeId}/${Date.now()}-${i}.${check.ext}`

      const { error } = await supabase.storage
        .from('recipe-photos')
        .upload(path, file, { contentType: check.contentType, upsert: false })

      if (error) throw new Error(error.message)

      const { data: { publicUrl } } = supabase.storage.from('recipe-photos').getPublicUrl(path)

      return prisma.recipePhoto.create({
        data: { recipeId, url: publicUrl, path, sortOrder: existingCount + i },
      })
    })
  )

  // Keep first photo synced to recipe.photoUrl for card thumbnails
  if (existingCount === 0 && uploaded[0]) {
    await prisma.recipe.update({
      where: { id: recipeId },
      data: { photoUrl: uploaded[0].url, photoPath: uploaded[0].path },
    })
  }

  return NextResponse.json(uploaded, { status: 201 })
}

// DELETE: remove a single photo by id
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { photoId } = await req.json()
  const photo = await prisma.recipePhoto.findFirst({
    where: { id: photoId, recipeId },
    include: { recipe: { select: { userId: true } } },
  })
  if (!photo || photo.recipe.userId !== user.id) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  await supabase.storage.from('recipe-photos').remove([photo.path])
  await prisma.recipePhoto.delete({ where: { id: photoId } })

  // Update recipe.photoUrl to next remaining photo
  const next = await prisma.recipePhoto.findFirst({ where: { recipeId }, orderBy: { sortOrder: 'asc' } })
  await prisma.recipe.update({
    where: { id: recipeId },
    data: { photoUrl: next?.url ?? null, photoPath: next?.path ?? null },
  })

  return NextResponse.json({ success: true })
}
