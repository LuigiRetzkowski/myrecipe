import { createHash, randomBytes, timingSafeEqual } from 'crypto'

// Personal connector keys look like "mrk_<43 base64url chars>" (256 bits of
// randomness). Only the SHA-256 hash is stored, which is enough for a random
// key of this length: it cannot be guessed or brute-forced from the hash.

export const TOKEN_PREFIX = 'mrk_'

export function generateToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function tokenHint(token: string): string {
  return token.slice(-4)
}

export function looksLikeToken(value: string): boolean {
  return /^mrk_[A-Za-z0-9_-]{43}$/.test(value)
}

// Reads the key from "Authorization: Bearer <key>" or "x-api-key: <key>",
// the two ways claude.ai can send a fixed key with each request.
export function extractToken(headers: Headers): string | null {
  const auth = headers.get('authorization')
  if (auth) {
    const m = auth.match(/^Bearer\s+(\S+)\s*$/i)
    if (m && looksLikeToken(m[1])) return m[1]
  }
  const apiKey = headers.get('x-api-key')?.trim()
  if (apiKey && looksLikeToken(apiKey)) return apiKey
  return null
}

export function hashesEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex')
  const bb = Buffer.from(b, 'hex')
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}
