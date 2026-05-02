import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Clock, Users, ExternalLink } from 'lucide-react'
import MacroCard from '@/components/recipe/MacroCard'
import { splitIngredient, isSpice, pluralizeUnit } from '@/lib/utils'
import ServingsAdjuster from '@/components/recipe/ServingsAdjuster'
import PhotoGallery from '@/components/recipe/PhotoGallery'
import RecipeActions from '@/components/recipe/RecipeActions'
import { SOURCE_TYPE_LABELS, DIFFICULTY_LABELS } from '@/types'
import { serverT } from '@/lib/serverLang'

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const t = await serverT()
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

  const totalTime = (recipe.prepTimeMins ?? 0) + (recipe.cookTimeMins ?? 0)

  return (
    <div className="max-w-2xl mx-auto">
      {/* Photo gallery */}
      {recipe.photos.length > 0 && (
        <PhotoGallery photos={recipe.photos} title={recipe.title} />
      )}
      {recipe.photos.length === 0 && recipe.photoUrl && (
        <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden mb-6 border" style={{ borderColor: 'var(--border)' }}>
          <Image src={recipe.photoUrl} alt={recipe.title} fill className="object-cover" priority />
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {recipe.title}
          </h1>
          {recipe.description && (
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>{recipe.description}</p>
          )}
        </div>
        <RecipeActions recipeId={recipe.id} />
      </div>

      {/* Meta row */}
      <div className="flex flex-wrap gap-3 mb-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
        <span className="flex items-center gap-1.5">
          <Users size={15} /> {recipe.servings} {t('servings')}
        </span>
        {totalTime > 0 && (
          <span className="flex items-center gap-1.5">
            <Clock size={15} /> {totalTime} {t('min')}
            {recipe.prepTimeMins && recipe.cookTimeMins && (
              <span style={{ color: 'var(--text-muted)' }}>
                ({recipe.prepTimeMins} {t('prepTime')} + {recipe.cookTimeMins} {t('cookTime')})
              </span>
            )}
          </span>
        )}
        {recipe.difficulty && (
          <span className="px-2 py-0.5 rounded-full text-xs capitalize" style={{ backgroundColor: 'var(--bg-surface)' }}>
            {DIFFICULTY_LABELS[recipe.difficulty]}
          </span>
        )}
        {recipe.sourceUrl && (
          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 underline underline-offset-2"
            style={{ color: 'var(--accent)' }}
          >
            <ExternalLink size={13} />
            {recipe.sourceType ? SOURCE_TYPE_LABELS[recipe.sourceType] ?? 'Source' : 'Source'}
          </a>
        )}
      </div>

      {/* Tags */}
      {recipe.recipeTags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {recipe.recipeTags.map(({ tag }) => (
            <span key={tag.id} className="px-3 py-1 rounded-full text-xs" style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
              {tag.name.toUpperCase()}
            </span>
          ))}
        </div>
      )}

      {/* Servings adjuster */}
      <ServingsAdjuster defaultServings={recipe.servings} ingredients={recipe.ingredients} />

      {/* Ingredients */}
      <section className="mb-8">
        <h2 className="text-base font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>{t('ingredients')}</h2>
        <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {[...recipe.ingredients]
            .sort((a, b) => {
              const aSpice = isSpice(a.rawInput, null)
              const bSpice = isSpice(b.rawInput, null)
              if (aSpice === bSpice) return a.sortOrder - b.sortOrder
              return aSpice ? 1 : -1
            })
            .map((ing) => {
            // Always parse name from rawInput — foodName is English (from Nutritionix) and must not be shown
            const { quantity: parsedQty, name } = splitIngredient(ing.rawInput, null)
            // If parsed quantity is a bare number (no unit letters), append the stored unit
            const isPureNumber = parsedQty && /^[\d\s\/\.,½¼¾⅓⅔⅛]+$/.test(parsedQty.trim())
            const numericVal = parsedQty ? parseFloat(parsedQty.trim().replace(',', '.')) : 1
            const displayUnit = ing.unit ? pluralizeUnit(ing.unit, numericVal) : null
            const rawQuantity = isPureNumber && displayUnit ? `${parsedQty.trim()} ${displayUnit}` : parsedQty
            // Also pluralize when unit is embedded in parsedQty (e.g. "3 Dose" → "3 Dosen")
            const quantity = rawQuantity ? rawQuantity.replace(
              /^([\d\s\/\.,½¼¾⅓⅔⅛]+)\s*([a-zA-ZäöüÄÖÜß]+)(.*)/,
              (_, num, unit, rest) => `${num.trim()} ${pluralizeUnit(unit, parseFloat(num.trim().replace(',', '.')))}${rest}`
            ) : rawQuantity
            return (
              <li key={ing.id} className="flex items-center gap-3 py-3">
                {/* Quantity badge */}
                {quantity ? (
                  <span
                    className="shrink-0 min-w-[4rem] text-center text-xs font-semibold px-2 py-1 rounded-lg"
                    style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
                  >
                    {quantity}
                  </span>
                ) : (
                  <span className="shrink-0 min-w-[4rem]" />
                )}

                {/* Ingredient name */}
                <span className="flex-1 text-sm capitalize" style={{ color: 'var(--text-primary)' }}>
                  {name}
                </span>

                {/* kcal badge — total for the full ingredient amount, not per serving */}
                {ing.caloriesPerServing != null && (
                  <span
                    className="shrink-0 text-xs font-medium px-2 py-1 rounded-lg"
                    style={{ backgroundColor: '#F9731618', color: 'var(--macro-calories)' }}
                  >
                    {Math.round(ing.caloriesPerServing * recipe.servings)} kcal
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {/* Instructions */}
      {recipe.instructions && (
        <section className="mb-8">
          <h2 className="text-base font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>{t('instructions')}</h2>
          <div className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
            {recipe.instructions}
          </div>
        </section>
      )}
    </div>
  )
}
