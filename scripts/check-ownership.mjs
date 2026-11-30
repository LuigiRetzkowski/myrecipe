// Diagnostic: list all User rows + every Recipe's userId so we can see if
// recipes point at orphaned (deleted/re-created) users.
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const users = await prisma.user.findMany({
  select: { id: true, email: true, displayName: true },
  orderBy: { email: 'asc' },
})
console.log(`\nUsers (${users.length}):`)
for (const u of users) {
  console.log(`  ${u.email}  [${u.id}]  displayName=${u.displayName ?? 'null'}`)
}

const recipes = await prisma.recipe.findMany({
  select: { id: true, title: true, userId: true, isPublic: true },
  orderBy: { title: 'asc' },
})
console.log(`\nRecipes (${recipes.length}):`)
for (const r of recipes) {
  const owner = users.find((u) => u.id === r.userId)
  const ownerLabel = owner ? `${owner.email}` : `*** ORPHAN userId=${r.userId} ***`
  console.log(`  ${r.isPublic ? '[pub]' : '[priv]'}  ${r.title}  →  ${ownerLabel}`)
}

await prisma.$disconnect()
