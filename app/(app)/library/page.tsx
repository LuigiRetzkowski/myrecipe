import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import RecipeCard from '@/components/recipe/RecipeCard'
import Link from 'next/link'
import { ChefHat } from 'lucide-react'
import { serverT } from '@/lib/serverLang'

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; search?: string; sort?: string }>
}) {
  const params = await searchParams
  const t = await serverT()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const recipes = await prisma.recipe.findMany({
    where: {
      userId: user!.id,
      ...(params.search ? { title: { contains: params.search, mode: 'insensitive' } } : {}),
      ...(params.tag ? { recipeTags: { some: { tag: { name: params.tag } } } } : {}),
    },
    include: {
      ingredients: { select: { caloriesPerServing: true, proteinG: true, carbsG: true, fatG: true } },
      recipeTags: { include: { tag: { select: { id: true, name: true } } } },
    },
    orderBy: params.sort === 'oldest' ? { createdAt: 'asc' }
      : params.sort === 'title' ? { title: 'asc' }
      : { createdAt: 'desc' },
  })

  // Get all tags for filter bar
  const allTags = await prisma.tag.findMany({
    where: { recipeTags: { some: { recipe: { userId: user!.id } } } },
    orderBy: { name: 'asc' },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{t('myRecipes')}</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {recipes.length} {recipes.length !== 1 ? t('recipePlural') : t('recipeSingular')}
          </p>
        </div>
      </div>

      {/* Search + sort */}
      <form className="flex gap-3 mb-5 flex-wrap">
        <input
          name="search"
          defaultValue={params.search}
          placeholder={t('searchPlaceholder')}
          className="flex-1 min-w-48 px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
        />
        <select
          name="sort"
          defaultValue={params.sort ?? 'newest'}
          className="px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
        >
          <option value="newest">{t('newestFirst')}</option>
          <option value="oldest">{t('oldestFirst')}</option>
          <option value="title">{t('sortAZ')}</option>
        </select>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {t('search')}
        </button>
      </form>

      {/* Tag filter */}
      {allTags.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-6">
          <Link
            href="/library"
            className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
            style={{
              backgroundColor: !params.tag ? 'var(--accent)' : 'var(--bg-surface)',
              color: !params.tag ? 'white' : 'var(--text-secondary)',
            }}
          >
            {t('all')}
          </Link>
          {allTags.map((tag) => (
            <Link
              key={tag.id}
              href={`/library?tag=${tag.name}`}
              className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
              style={{
                backgroundColor: params.tag === tag.name ? 'var(--accent)' : 'var(--bg-surface)',
                color: params.tag === tag.name ? 'white' : 'var(--text-secondary)',
              }}
            >
              {tag.name.toUpperCase()}
            </Link>
          ))}
        </div>
      )}

      {/* Recipe grid */}
      {recipes.length === 0 ? (
        <div className="text-center py-24">
          <ChefHat size={48} className="mx-auto mb-4" style={{ color: 'var(--border-strong)' }} />
          <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
            {params.search || params.tag ? t('noRecipesFound') : t('cookbookEmpty')}
          </h2>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            {params.search || params.tag ? t('tryDifferentSearch') : t('addFirstRecipeHint')}
          </p>
          {!params.search && !params.tag && (
            <Link
              href="/recipes/new"
              className="inline-flex px-5 py-2.5 rounded-lg text-sm font-medium text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {t('addRecipe')}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      )}
    </div>
  )
}
