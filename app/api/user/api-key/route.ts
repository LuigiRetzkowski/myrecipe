import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { encryptSecret, isEncryptionConfigured } from '@/lib/apiKeyCrypto'

// Lets each signed-in user save, check and remove their own Anthropic API
// key. The full key is never sent back to the browser: GET returns only
// whether a key is saved and its last 4 characters.

const SaveKeySchema = z.object({
  apiKey: z.string().trim().min(20).max(300).startsWith('sk-ant-'),
})

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function GET() {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const row = await prisma.userApiKey.findUnique({ where: { userId: user.id }, select: { keyHint: true, updatedAt: true } })
  return NextResponse.json({ hasKey: !!row, keyHint: row?.keyHint ?? null, updatedAt: row?.updatedAt ?? null })
}

export async function PUT(req: NextRequest) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!isEncryptionConfigured()) {
    return NextResponse.json({ error: 'encryptionNotConfigured' }, { status: 500 })
  }

  const parsed = SaveKeySchema.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return NextResponse.json({ error: 'invalidFormat' }, { status: 400 })
  const apiKey = parsed.data.apiKey

  // Check the key against Anthropic before saving it. Listing models is free
  // and needs a valid key, so it is a cheap way to catch typos.
  let check: Response
  try {
    check = await fetch('https://api.anthropic.com/v1/models?limit=1', {
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      cache: 'no-store',
    })
  } catch {
    return NextResponse.json({ error: 'checkFailed' }, { status: 502 })
  }
  if (check.status === 401 || check.status === 403) {
    return NextResponse.json({ error: 'rejected' }, { status: 400 })
  }
  if (!check.ok) {
    return NextResponse.json({ error: 'checkFailed' }, { status: 502 })
  }

  // The users row is created lazily elsewhere; make sure it exists first.
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  const data = { encryptedKey: encryptSecret(apiKey), keyHint: apiKey.slice(-4) }
  const row = await prisma.userApiKey.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
    select: { keyHint: true, updatedAt: true },
  })
  return NextResponse.json({ hasKey: true, keyHint: row.keyHint, updatedAt: row.updatedAt })
}

export async function DELETE() {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await prisma.userApiKey.deleteMany({ where: { userId: user.id } })
  return NextResponse.json({ hasKey: false, keyHint: null, updatedAt: null })
}
