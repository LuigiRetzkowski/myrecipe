// Validation for photos users upload to the public "recipe-photos" bucket.
// Only real image types are accepted, and the stored file extension and
// content type come from this allowlist, never from the uploaded file name,
// so nobody can host e.g. an .html or .svg file on the public bucket.

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB

const ALLOWED: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
}

export type ImageCheck = { ok: true; ext: string; contentType: string } | { ok: false; error: string }

export function checkImage(file: File): ImageCheck {
  const contentType = (file.type || '').toLowerCase()
  const ext = ALLOWED[contentType]
  if (!ext) return { ok: false, error: 'Nur Bilder (JPG, PNG, WebP, GIF, HEIC) sind erlaubt.' }
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: 'Das Bild ist größer als 10 MB.' }
  return { ok: true, ext, contentType }
}
