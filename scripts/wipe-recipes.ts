import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const email = 'user@example.com'
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    console.log(`No user found for ${email}`)
    return
  }

  const recipes = await prisma.recipe.findMany({ where: { userId: user.id }, select: { id: true } })
  const recipeIds = recipes.map((r) => r.id)
  console.log(`Wiping ${recipeIds.length} recipes for ${email}…`)

  // Cascade: ingredients, recipe_photos, recipe_tags all have onDelete: Cascade
  const del = await prisma.recipe.deleteMany({ where: { userId: user.id } })
  console.log(`Deleted ${del.count} recipes (ingredients/photos/tags cascaded).`)

  // Clean up orphan tags (tags created via custom user input that no recipe references)
  const orphanTags = await prisma.tag.deleteMany({
    where: { isPreset: false, recipeTags: { none: {} } },
  })
  console.log(`Deleted ${orphanTags.count} orphan custom tags.`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
