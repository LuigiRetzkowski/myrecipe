import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import EditRecipeForm from './EditRecipeForm'

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const recipe = await prisma.recipe.findFirst({
    where: { id, userId: user!.id },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: true } },
      photos: { orderBy: { sortOrder: 'asc' } },
    },
  })

  if (!recipe) notFound()

  return <EditRecipeForm recipe={recipe} />
}
