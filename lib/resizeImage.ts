// Shrinks phone photos in the browser before upload. A modern phone photo is
// 3–8 MB, but Vercel accepts at most 4.5 MB per request and Claude at most
// 5 MB per image, so uploads from a phone would fail without this. A 1600 px
// JPEG is plenty for recipe photos and for reading a cookbook page.

export async function shrinkImage(file: File, maxDim = 1600, quality = 0.85): Promise<File> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/') || file.type === 'image/gif') return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob || (blob.size >= file.size && file.type === 'image/jpeg')) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified })
  } catch {
    // e.g. HEIC on a browser that cannot decode it: send the original
    return file
  }
}

// Uploads photos one request at a time so no single request gets too big.
export async function uploadRecipePhotos(recipeId: string, files: File[]): Promise<string | null> {
  for (const file of files) {
    const fd = new FormData()
    fd.append('files', await shrinkImage(file))
    const res = await fetch(`/api/recipes/${recipeId}/photos`, { method: 'POST', body: fd })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      return data.error ?? 'Foto-Upload fehlgeschlagen'
    }
  }
  return null
}
