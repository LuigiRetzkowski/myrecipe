import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import RecipeCard from '@/components/recipe/RecipeCard'
import LibrarySearchBar from '@/components/library/LibrarySearchBar'
import Link from 'next/link'
import { ChefHat } from 'lucide-react'
import { serverT } from '@/lib/serverLang'
import { PRESET_TAGS } from '@/types'

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; search?: string; sort?: string; mine?: string; user?: string }>
}) {
  const params = await searchParams
  const t = await serverT()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const onlyMine = params.mine === '1'
  const userFilter = params.user ?? null

  // Search matches either the title OR the owner's name/email — so typing
  // someone's username in the search bar surfaces all their recipes.
  const searchClause = params.search
    ? {
        OR: [
          { title: { contains: params.search, mode: 'insensitive' as const } },
          { user: { displayName: { contains: params.search, mode: 'insensitive' as const } } },
          { user: { email: { contains: params.search, mode: 'insensitive' as const } } },
        ],
      }
    : null

  // Visibility predicate: "Meine Rezepte" → owned + saved; specific user
  // filter → that user's PUBLIC recipes (or own private if you're filtering
  // for yourself); default → public + own.
  const visibilityClause = onlyMine
    ? { OR: [{ userId: user!.id }, { savedBy: { some: { userId: user!.id } } }] }
    : userFilter
    ? userFilter === user!.id
      ? { userId: user!.id }
      : { userId: userFilter, isPublic: true }
    : { OR: [{ isPublic: true }, { userId: user!.id }] }

  const recipes = await prisma.recipe.findMany({
    where: {
      AND: [
        visibilityClause,
        ...(searchClause ? [searchClause] : []),
        ...(params.tag ? [{ recipeTags: { some: { tag: { name: params.tag } } } }] : []),
      ],
    },
    include: {
      ingredients: { select: { caloriesPerServing: true, proteinG: true, carbsG: true, fatG: true } },
      recipeTags: { include: { tag: { select: { id: true, name: true } } } },
      user: { select: { id: true, displayName: true, email: true } },
    },
    orderBy: params.sort === 'oldest' ? { createdAt: 'asc' }
      : params.sort === 'title' ? { title: 'asc' }
      : params.sort === 'rating' ? [{ ratingAvg: { sort: 'desc', nulls: 'last' } }, { ratingCount: 'desc' }, { createdAt: 'desc' }]
      : { createdAt: 'desc' },
  })

  // Tags from any recipe the user can see (own + public).
  const [allTags, dbUser, filteredUser] = await Promise.all([
    prisma.tag.findMany({
      where: {
        recipeTags: {
          some: { recipe: { OR: [{ isPublic: true }, { userId: user!.id }] } },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findUnique({ where: { id: user!.id }, select: { showCustomTags: true } }),
    userFilter
      ? prisma.user.findUnique({ where: { id: userFilter }, select: { id: true, displayName: true, email: true } })
      : Promise.resolve(null),
  ])
  const showCustomTags = dbUser?.showCustomTags ?? true
  const presetSet = new Set<string>(PRESET_TAGS)
  const visibleTags = showCustomTags ? allTags : allTags.filter((t) => presetSet.has(t.name))
  const filteredUserLabel = filteredUser
    ? filteredUser.displayName ?? filteredUser.email?.split('@')[0] ?? '—'
    : null

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('myRecipes')}</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {recipes.length} {recipes.length !== 1 ? t('recipePlural') : t('recipeSingular')}
          </p>
        </div>
      </div>

      <LibrarySearchBar
        initialSearch={params.search}
        initialSort={params.sort}
        preserveTag={params.tag}
        preserveMine={onlyMine}
      />

      {/* User filter pill — only when ?user= is set. Click X to clear. */}
      {filteredUserLabel && (
        <div className="flex items-center gap-2 mb-5 text-sm">
          <span style={{ color: 'var(--text-muted)' }}>{t('filteredByUser')}:</span>
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium"
            style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
          >
            {filteredUserLabel}
            <Link
              href={`/library${(() => {
                const sp = new URLSearchParams()
                if (params.tag) sp.set('tag', params.tag)
                if (params.search) sp.set('search', params.search)
                if (params.sort && params.sort !== 'newest') sp.set('sort', params.sort)
                if (onlyMine) sp.set('mine', '1')
                const qs = sp.toString()
                return qs ? `?${qs}` : ''
              })()}`}
              className="ml-0.5 opacity-70 hover:opacity-100"
              aria-label={t('cancel')}
            >
              ×
            </Link>
          </span>
        </div>
      )}

      {/* Tag filter */}
      {visibleTags.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-6">
          <Link
            href="/library"
            className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
            style={{
              backgroundColor: !params.tag && !onlyMine ? 'var(--accent)' : 'var(--bg-surface)',
              color: !params.tag && !onlyMine ? 'white' : 'var(--text-secondary)',
            }}
          >
            {t('all')}
          </Link>
          <Link
            href={onlyMine
              ? (params.tag ? `/library?tag=${params.tag}` : '/library')
              : (params.tag ? `/library?tag=${params.tag}&mine=1` : '/library?mine=1')}
            className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
            style={{
              backgroundColor: onlyMine ? 'var(--accent)' : 'var(--bg-surface)',
              color: onlyMine ? 'white' : 'var(--text-secondary)',
            }}
          >
            {t('myRecipesFilter')}
          </Link>
          {visibleTags.map((tag) => (
            <Link
              key={tag.id}
              href={onlyMine ? `/library?tag=${tag.name}&mine=1` : `/library?tag=${tag.name}`}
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
          <h2 className="font-display text-2xl font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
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
            <RecipeCard key={recipe.id} recipe={recipe} showCustomTags={showCustomTags} currentUserId={user!.id} />
          ))}
        </div>
      )}
    </div>
  )
}
