// Print every recipe that has the given tag(s).
// Usage: node --env-file=.env scripts/find-tag-sources.mjs fitness hearty
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const wanted = process.argv.slice(2).map((s) => s.toLowerCase())
if (wanted.length === 0) {
  console.error('Pass tag names as args, e.g.: node ... find-tag-sources.mjs fitness hearty')
  process.exit(1)
}

for (const name of wanted) {
  const tag = await prisma.tag.findUnique({ where: { name } })
  if (!tag) { console.log(`[${name}] not found`); continue }
  const recipes = await prisma.recipe.findMany({
    where: { recipeTags: { some: { tagId: tag.id } } },
    select: { id: true, title: true, sourceType: true },
  })
  console.log(`[${name}] ${recipes.length} recipe(s):`)
  for (const r of recipes) console.log(`  - ${r.title}  (${r.sourceType ?? 'no source'})  [${r.id}]`)
}

await prisma.$disconnect()
