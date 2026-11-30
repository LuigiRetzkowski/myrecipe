// One-off: flip every existing private recipe in the DB to public.
// Run after the schema default for `isPublic` changed from false → true,
// to bring the existing rows in line with the new "public by default" policy.
//
//   node --env-file=.env scripts/flip-existing-to-public.mjs
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const result = await prisma.recipe.updateMany({
  where: { isPublic: false },
  data: { isPublic: true },
})
console.log(`Flipped ${result.count} recipe(s) from private → public.`)

const total = await prisma.recipe.count()
const pub = await prisma.recipe.count({ where: { isPublic: true } })
console.log(`Now: ${pub} of ${total} recipes are public.`)

await prisma.$disconnect()
