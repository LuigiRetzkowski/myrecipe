import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { sumMacros } from '@/lib/utils'
import { serverT } from '@/lib/serverLang'

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const t = await serverT()
  const dbUser = await prisma.user.findUnique({ where: { id: user!.id } })
  const recipeCount = await prisma.recipe.count({ where: { userId: user!.id } })

  const recentRecipes = await prisma.recipe.findMany({
    where: { userId: user!.id },
    include: {
      ingredients: { select: { caloriesPerServing: true, proteinG: true, carbsG: true, fatG: true } },
      recipeTags: { include: { tag: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 4,
  })

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {(dbUser?.displayName ?? user?.email ?? '?')[0].toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {dbUser?.displayName ?? 'Chef'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="rounded-xl border p-4 text-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <p className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>{recipeCount}</p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{t('recipesSaved')}</p>
        </div>
        <Link href="/settings" className="rounded-xl border p-4 text-center flex flex-col items-center justify-center transition-colors hover:bg-[var(--bg-surface)]" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('settings')}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('unitsAndAccount')}</p>
        </Link>
      </div>

      {/* Recent recipes */}
      {recentRecipes.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{t('recentRecipes')}</h2>
            <Link href="/library" className="text-sm" style={{ color: 'var(--accent)' }}>{t('seeAll')}</Link>
          </div>
          <div className="space-y-3">
            {recentRecipes.map((recipe) => {
              const { perServing } = sumMacros(recipe.ingredients, recipe.servings)
              return (
                <Link
                  key={recipe.id}
                  href={`/recipes/${recipe.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl border transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                >
                  {recipe.photoUrl ? (
                    <img src={recipe.photoUrl} alt={recipe.title} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg flex items-center justify-center text-xl shrink-0" style={{ backgroundColor: 'var(--bg-surface)' }}>
                      🍽️
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{recipe.title}</p>
                    {perServing.calories > 0 && (
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {Math.round(perServing.calories)} kcal · {Math.round(perServing.protein)}g {t('protein').toLowerCase()}
                      </p>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
