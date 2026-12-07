import { describe, it, expect, beforeEach } from 'vitest'
import { encryptSecret, decryptSecret, isEncryptionConfigured } from '@/lib/apiKeyCrypto'

describe('apiKeyCrypto', () => {
  beforeEach(() => {
    process.env.API_KEY_ENCRYPTION_SECRET = 'test-secret-that-is-long-enough-123'
  })

  it('round-trips a key', () => {
    const enc = encryptSecret('sk-ant-api03-example')
    expect(enc).not.toContain('sk-ant')
    expect(decryptSecret(enc)).toBe('sk-ant-api03-example')
  })

  it('uses a fresh IV each time', () => {
    expect(encryptSecret('same')).not.toBe(encryptSecret('same'))
  })

  it('fails with a different secret', () => {
    const enc = encryptSecret('sk-ant-api03-example')
    process.env.API_KEY_ENCRYPTION_SECRET = 'another-secret-that-is-long-enough'
    expect(() => decryptSecret(enc)).toThrow()
  })

  it('reports a missing secret', () => {
    delete process.env.API_KEY_ENCRYPTION_SECRET
    expect(isEncryptionConfigured()).toBe(false)
    expect(() => encryptSecret('x')).toThrow()
  })
})
