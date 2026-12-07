import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { generateToken, hashToken, tokenHint } from '@/lib/mcp/token'

// Create (or replace) and revoke the signed-in user's personal key for the
// Claude connector. The full key is returned exactly once, by POST.

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function POST() {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, email: user.email! },
    update: {},
  })

  const token = generateToken()
  const data = { tokenHash: hashToken(token), tokenHint: tokenHint(token), createdAt: new Date(), lastUsedAt: null }
  await prisma.userMcpToken.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  })
  return NextResponse.json({ token, tokenHint: data.tokenHint }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function DELETE() {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await prisma.userMcpToken.deleteMany({ where: { userId: user.id } })
  return NextResponse.json({ ok: true })
}
