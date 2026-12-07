import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { extractToken, hashToken } from '@/lib/mcp/token'
import { handleMessage } from '@/lib/mcp/server'

// MCP endpoint for the Claude connector. Every request must carry the user's
// personal key (Settings > Claude-Connector) as "Authorization: Bearer mrk_…".
// The key decides whose recipe library the tools act on.

export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 200_000

function unauthorized() {
  return NextResponse.json(
    { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Missing or invalid key. Create one in the app under Settings > Claude-Connector.' } },
    { status: 401 }
  )
}

export async function POST(req: NextRequest) {
  const token = extractToken(req.headers)
  if (!token) return unauthorized()

  const row = await prisma.userMcpToken.findUnique({ where: { tokenHash: hashToken(token) }, select: { userId: true, lastUsedAt: true } })
  if (!row) return unauthorized()

  // Remember roughly when the key was last used (shown in the settings).
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60 * 60 * 1000) {
    await prisma.userMcpToken.update({ where: { userId: row.userId }, data: { lastUsedAt: new Date() } }).catch(() => {})
  }

  const raw = await req.text()
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, { status: 413 })
  }
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 })
  }

  const ctx = { prisma, userId: row.userId, baseUrl: req.nextUrl.origin }
  if (Array.isArray(body)) {
    if (body.length === 0 || body.length > 20) {
      return NextResponse.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, { status: 400 })
    }
    const replies = (await Promise.all(body.map((m) => handleMessage(ctx, m)))).filter(Boolean)
    return replies.length ? NextResponse.json(replies) : new NextResponse(null, { status: 202 })
  }
  const reply = await handleMessage(ctx, body)
  return reply ? NextResponse.json(reply) : new NextResponse(null, { status: 202 })
}

// No server-initiated stream and no sessions: GET and DELETE are not offered.
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } })
}

export function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: 'POST' } })
}
