import { describe, it, expect } from 'vitest'
import { limitConnections } from '@/lib/dbUrl'

describe('limitConnections', () => {
  it('adds the limit to a URL without parameters', () => {
    expect(limitConnections('postgresql://u:p@host:5432/db', 3)).toBe('postgresql://u:p@host:5432/db?connection_limit=3')
  })

  it('appends the limit to existing parameters', () => {
    expect(limitConnections('postgresql://u:p@host:6543/db?pgbouncer=true', 2)).toBe(
      'postgresql://u:p@host:6543/db?pgbouncer=true&connection_limit=2'
    )
  })

  it('keeps a limit that is already set', () => {
    const url = 'postgresql://u:p@host:6543/db?connection_limit=5&pgbouncer=true'
    expect(limitConnections(url, 2)).toBe(url)
  })

  it('passes a missing URL through', () => {
    expect(limitConnections(undefined, 2)).toBeUndefined()
  })
})
