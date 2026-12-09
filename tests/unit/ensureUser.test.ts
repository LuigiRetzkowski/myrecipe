import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Prisma } from '@prisma/client'

const { findUnique, create } = vi.hoisted(() => ({ findUnique: vi.fn(), create: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique, create } } }))

import { displayNameFromMetadata, ensureUser } from '@/lib/ensureUser'

const authUser = { id: 'u1', email: 'someone@example.com', user_metadata: { display_name: ' Pedro ' } }

function uniqueViolation() {
  return new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' })
}

describe('displayNameFromMetadata', () => {
  it('returns the trimmed sign-up name', () => {
    expect(displayNameFromMetadata({ display_name: '  Pedro ' })).toBe('Pedro')
  })

  it('returns null when there is no usable name', () => {
    expect(displayNameFromMetadata(null)).toBeNull()
    expect(displayNameFromMetadata(undefined)).toBeNull()
    expect(displayNameFromMetadata({})).toBeNull()
    expect(displayNameFromMetadata({ display_name: '   ' })).toBeNull()
    expect(displayNameFromMetadata({ display_name: 42 })).toBeNull()
  })

  it('rejects names longer than the profile limit', () => {
    expect(displayNameFromMetadata({ display_name: 'x'.repeat(50) })).toBe('x'.repeat(50))
    expect(displayNameFromMetadata({ display_name: 'x'.repeat(51) })).toBeNull()
  })
})

describe('ensureUser', () => {
  beforeEach(() => {
    findUnique.mockReset()
    create.mockReset()
  })

  it('returns an existing row untouched', async () => {
    const row = { id: 'u1', displayName: null }
    findUnique.mockResolvedValue(row)
    expect(await ensureUser(authUser)).toBe(row)
    expect(create).not.toHaveBeenCalled()
  })

  it('creates a new row with the name chosen at sign-up', async () => {
    findUnique.mockResolvedValue(null)
    create.mockImplementation(async ({ data }) => data)
    expect(await ensureUser(authUser)).toEqual({ id: 'u1', email: 'someone@example.com', displayName: 'Pedro' })
  })

  it('creates the row without a name when the name is already taken', async () => {
    findUnique.mockResolvedValue(null)
    create.mockRejectedValueOnce(uniqueViolation()).mockImplementation(async ({ data }) => data)
    expect(await ensureUser(authUser)).toEqual({ id: 'u1', email: 'someone@example.com' })
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('returns the row another request created in the meantime', async () => {
    const row = { id: 'u1', displayName: 'Pedro' }
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(row)
    create.mockRejectedValueOnce(uniqueViolation())
    expect(await ensureUser(authUser)).toBe(row)
    expect(create).toHaveBeenCalledTimes(1)
  })
})
