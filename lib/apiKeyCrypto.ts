import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'

// Encrypts per-user API keys before they are written to the database, so a
// leaked database dump does not leak usable keys. The secret lives only in
// the server environment (API_KEY_ENCRYPTION_SECRET).

const VERSION = 'v1'

function getKey(): Buffer {
  const secret = process.env.API_KEY_ENCRYPTION_SECRET
  if (!secret || secret.length < 16) {
    throw new Error('API_KEY_ENCRYPTION_SECRET is missing or shorter than 16 characters')
  }
  return createHash('sha256').update(secret).digest()
}

export function isEncryptionConfigured(): boolean {
  const secret = process.env.API_KEY_ENCRYPTION_SECRET
  return !!secret && secret.length >= 16
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [VERSION, iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join(':')
}

export function decryptSecret(payload: string): string {
  const [version, iv, tag, ciphertext] = payload.split(':')
  if (version !== VERSION || !iv || !tag || !ciphertext) throw new Error('Unknown encrypted secret format')
  const decipher = createDecipheriv('aes-256-gcm', getKey(), Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8')
}
