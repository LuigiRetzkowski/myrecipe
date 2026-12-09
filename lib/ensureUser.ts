import { Prisma, type User } from '@prisma/client'
import { prisma } from '@/lib/prisma'

// The part of a Supabase auth user that we need here.
type AuthUser = {
  id: string
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}

const MAX_DISPLAY_NAME = 50

// The name typed on the sign-up form travels in the Supabase auth metadata
// (`display_name`). It is user-supplied, so trim and bound it; anything
// unusable counts as "no name".
export function displayNameFromMetadata(metadata: Record<string, unknown> | null | undefined): string | null {
  const raw = metadata?.display_name
  if (typeof raw !== 'string') return null
  const name = raw.trim()
  if (name === '' || name.length > MAX_DISPLAY_NAME) return null
  return name
}

function isUniqueViolation(err: unknown): err is Prisma.PrismaClientKnownRequestError {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
}

// Returns the app's `users` row for a signed-in Supabase user, creating it on
// first use. A new row takes over the display name chosen at sign-up, so that
// recipes, comments and ratings always show who they belong to. An existing
// row is never changed here: the profile page owns later edits.
export async function ensureUser(authUser: AuthUser): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { id: authUser.id } })
  if (existing) return existing

  const base = { id: authUser.id, email: authUser.email! }
  const displayName = displayNameFromMetadata(authUser.user_metadata)

  try {
    return await prisma.user.create({ data: { ...base, displayName } })
  } catch (err) {
    if (!isUniqueViolation(err)) throw err
    // Either a parallel request created the row first, or the chosen name is
    // already taken by someone else.
    const raced = await prisma.user.findUnique({ where: { id: authUser.id } })
    if (raced) return raced
    return prisma.user.create({ data: base })
  }
}
