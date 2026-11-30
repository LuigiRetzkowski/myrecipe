import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

const users = await prisma.user.findMany({
  where: { displayName: { not: null } },
  select: { id: true, email: true, displayName: true },
})
const seen = new Map()
for (const u of users) {
  const key = u.displayName.toLowerCase()
  if (!seen.has(key)) seen.set(key, [])
  seen.get(key).push(u)
}
const dupes = [...seen.entries()].filter(([, list]) => list.length > 1)
if (dupes.length === 0) {
  console.log(`OK — ${users.length} user(s) with displayName, no duplicates.`)
} else {
  console.log(`Found ${dupes.length} duplicate displayName(s):`)
  for (const [name, list] of dupes) {
    console.log(`  "${name}":`)
    for (const u of list) console.log(`    - ${u.email}  [${u.id}]`)
  }
}
await prisma.$disconnect()
