import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { Download } from 'lucide-react'
import { sumMacros } from '@/lib/utils'
import { serverT } from '@/lib/serverLang'
import DisplayNameEditor from '@/components/profile/DisplayNameEditor'

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const t = await serverT()
  const dbUser = await prisma.user.findUnique({ where: { id: user!.id } })

  // "Your recipes" on the profile mirrors the library's "Meine Rezepte"
  // filter: owned + saved-by-me. Saved ones get a small "Gespeichert" badge
  // in the list so you know which is which.
  const ownedOrSaved = {
    OR: [
      { userId: user!.id },
      { savedBy: { some: { userId: user!.id } } },
    ],
  }

  const recipeCount = await prisma.recipe.count({ where: ownedOrSaved })

  const recentRecipes = await prisma.recipe.findMany({
    where: ownedOrSaved,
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
        <div className="min-w-0">
          <DisplayNameEditor
            initialName={dbUser?.displayName ?? null}
            fallback={user?.email?.split('@')[0] ?? 'Chef'}
          />
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="card-organic border p-5 text-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <p className="font-display text-4xl font-semibold tracking-tight" style={{ color: 'var(--accent)' }}>{recipeCount}</p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{t('recipesSaved')}</p>
        </div>
        <Link href="/settings" className="card-organic border p-5 text-center flex flex-col items-center justify-center transition-colors hover:bg-[var(--bg-surface)]" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('settings')}</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('unitsAndAccount')}</p>
        </Link>
      </div>

      {/* Backup */}
      {recipeCount > 0 && (
        <section className="card-organic border p-5 mb-8" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <h2 className="font-display text-lg font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>{t('backup')}</h2>
          <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>{t('backupDesc')}</p>
          <a
            href="/api/recipes/export"
            download
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            <Download size={14} /> {t('exportAllJson')}
          </a>
        </section>
      )}

      {/* Recent recipes */}
      {recentRecipes.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>{t('recentRecipes')}</h2>
            <Link href="/library" className="text-sm" style={{ color: 'var(--accent)' }}>{t('seeAll')}</Link>
          </div>
          <div className="space-y-3">
            {recentRecipes.map((recipe) => {
              const { perServing } = sumMacros(recipe.ingredients, recipe.servings)
              const isSaved = recipe.userId !== user!.id
              return (
                <Link
                  key={recipe.id}
                  href={`/recipes/${recipe.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl border transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                >
                  <img
                    src={recipe.photoUrl ?? '/recipe-default.jpg'}
                    alt={recipe.title}
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{recipe.title}</p>
                      {isSaved && (
                        <span
                          className="shrink-0 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
                        >
                          {t('saved')}
                        </span>
                      )}
                    </div>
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
