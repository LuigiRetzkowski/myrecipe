import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import EditRecipeForm from './EditRecipeForm'
import { PRESET_TAGS } from '@/types'

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [recipe, dbUser, allUserTags] = await Promise.all([
    prisma.recipe.findFirst({
      where: { id, userId: user!.id },
      include: {
        ingredients: { orderBy: { sortOrder: 'asc' } },
        recipeTags: { include: { tag: true } },
        photos: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    prisma.user.findUnique({ where: { id: user!.id }, select: { showCustomTags: true } }),
    prisma.tag.findMany({
      where: { recipeTags: { some: { recipe: { userId: user!.id } } } },
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  if (!recipe) notFound()

  const preset = new Set<string>(PRESET_TAGS)
  const customTags = allUserTags.map((t) => t.name).filter((n) => !preset.has(n))
  const showCustomTags = dbUser?.showCustomTags ?? true

  return <EditRecipeForm recipe={recipe} customTags={customTags} showCustomTags={showCustomTags} />
}
