import { describe, it, expect } from 'vitest'
import { checkImage, MAX_IMAGE_BYTES } from '@/lib/imageUpload'

function fakeFile(type: string, size: number, name = 'x') {
  return { type, size, name } as unknown as File
}

describe('checkImage', () => {
  it('accepts photos and derives the extension from the type', () => {
    expect(checkImage(fakeFile('image/jpeg', 1000, 'evil.html'))).toEqual({ ok: true, ext: 'jpg', contentType: 'image/jpeg' })
    expect(checkImage(fakeFile('image/png', 1000))).toMatchObject({ ok: true, ext: 'png' })
  })
  it('rejects non-images, svg and oversized files', () => {
    expect(checkImage(fakeFile('text/html', 10)).ok).toBe(false)
    expect(checkImage(fakeFile('image/svg+xml', 10)).ok).toBe(false)
    expect(checkImage(fakeFile('', 10)).ok).toBe(false)
    expect(checkImage(fakeFile('image/jpeg', MAX_IMAGE_BYTES + 1)).ok).toBe(false)
  })
})
