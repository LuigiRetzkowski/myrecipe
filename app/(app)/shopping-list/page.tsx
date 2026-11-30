import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import ShoppingListView from '@/components/shopping/ShoppingListView'

export default async function ShoppingListPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [items, dbUser] = await Promise.all([
    prisma.shoppingListItem.findMany({
      where: { userId: user!.id },
      orderBy: [{ createdAt: 'desc' }],
    }),
    prisma.user.findUnique({ where: { id: user!.id } }),
  ])

  const groupBy = ((dbUser as { shoppingGroupBy?: string } | null)?.shoppingGroupBy ?? 'ingredient') as 'ingredient' | 'recipe'

  return <ShoppingListView
    initialGroupBy={groupBy}
    initialItems={items.map((i) => ({
      id: i.id,
      batchId: i.batchId,
      recipeId: i.recipeId,
      recipeTitle: i.recipeTitle,
      rawInput: i.rawInput,
      foodName: i.foodName,
      category: i.category,
      quantity: i.quantity,
      unit: i.unit,
      checked: i.checked,
      createdAt: i.createdAt.toISOString(),
    }))}
  />
}
