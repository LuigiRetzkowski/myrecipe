import { prisma } from '@/lib/prisma'

type StorageBucket = {
  remove: (paths: string[]) => Promise<{ error: unknown }>
}
type StorageClient = { from: (bucket: string) => StorageBucket }
type SupabaseLike = { storage: StorageClient }

const BUCKET = 'recipe-photos'

function collectPaths(recipes: Array<{
  photoPath: string | null
  photos: Array<{ path: string }>
}>): string[] {
  const paths = new Set<string>()
  for (const r of recipes) {
    if (r.photoPath) paths.add(r.photoPath)
    for (const p of r.photos) if (p.path) paths.add(p.path)
  }
  return Array.from(paths)
}

async function removeFromStorage(supabase: SupabaseLike, paths: string[]) {
  if (paths.length === 0) return
  // Supabase accepts large batches but chunking keeps payloads bounded.
  for (let i = 0; i < paths.length; i += 100) {
    await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100))
  }
}

// Deletes a single recipe — caller must verify ownership first.
// Removes Supabase Storage files for both legacy `photoPath` and all `photos[].path`.
// DB cascade handles ingredients/photos/recipeTags.
export async function deleteRecipeById(supabase: SupabaseLike, recipeId: string) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { photoPath: true, photos: { select: { path: true } } },
  })
  if (!recipe) return { deletedFiles: 0 }

  const paths = collectPaths([recipe])
  await removeFromStorage(supabase, paths)
  await prisma.recipe.delete({ where: { id: recipeId } })
  return { deletedFiles: paths.length }
}

// Deletes every recipe owned by `userId` plus all associated storage files.
export async function deleteAllRecipesForUser(supabase: SupabaseLike, userId: string) {
  const recipes = await prisma.recipe.findMany({
    where: { userId },
    select: { id: true, photoPath: true, photos: { select: { path: true } } },
  })

  const paths = collectPaths(recipes)
  await removeFromStorage(supabase, paths)
  const result = await prisma.recipe.deleteMany({ where: { userId } })
  return { deletedCount: result.count, deletedFiles: paths.length }
}
