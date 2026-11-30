import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Clock, Users, ExternalLink } from 'lucide-react'
import MacroCard from '@/components/recipe/MacroCard'
import { splitIngredient, isSpice, pluralizeUnit } from '@/lib/utils'
import PhotoGallery from '@/components/recipe/PhotoGallery'
import RecipeActions from '@/components/recipe/RecipeActions'
import RecipeRating from '@/components/recipe/RecipeRating'
import AddToShoppingListButton from '@/components/recipe/AddToShoppingListButton'
import CommentSection from '@/components/recipe/CommentSection'
import SectionDivider from '@/components/layout/SectionDivider'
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
    where: { id, OR: [{ isPublic: true }, { userId: user!.id }] },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' } },
      recipeTags: { include: { tag: true } },
      photos: { orderBy: { sortOrder: 'asc' } },
      user: { select: { id: true, displayName: true, email: true } },
      ratings: { where: { userId: user!.id }, select: { value: true } },
      savedBy: { where: { userId: user!.id }, select: { userId: true } },
      comments: {
        orderBy: { createdAt: 'asc' },
        include: { user: { select: { id: true, displayName: true, email: true } } },
      },
    },
  })

  if (!recipe) notFound()

  const isOwner = recipe.userId === user!.id
  const myRatingValue = recipe.ratings[0]?.value ?? null
  const initiallySaved = recipe.savedBy.length > 0

  const totalTime = (recipe.prepTimeMins ?? 0) + (recipe.cookTimeMins ?? 0)

  return (
    <div className="max-w-2xl mx-auto">
      {/* Photo gallery */}
      {recipe.photos.length > 0 && (
        <PhotoGallery photos={recipe.photos} title={recipe.title} />
      )}
      {recipe.photos.length === 0 && (
        <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden mb-6 border" style={{ borderColor: 'var(--border)' }}>
          <Image src={recipe.photoUrl ?? '/recipe-default.jpg'} alt={recipe.title} fill className="object-cover" priority />
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1">
          <h1 className="font-display text-4xl font-semibold tracking-tight leading-tight" style={{ color: 'var(--text-primary)' }}>
            {recipe.title}
          </h1>
          {recipe.description && (
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>{recipe.description}</p>
          )}
          {(!isOwner || !recipe.isPublic) && (
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {!isOwner && (
                <>
                  {t('byAuthor')}{' '}
                  <Link
                    href={`/library?user=${recipe.userId}`}
                    className="hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {recipe.user?.displayName ?? recipe.user?.email?.split('@')[0] ?? '—'}
                  </Link>
                </>
              )}
              {!isOwner && !recipe.isPublic && <> · </>}
              {!recipe.isPublic && <span style={{ color: 'var(--accent)' }}>{t('private')}</span>}
            </p>
          )}
          <div className="mt-2">
            <RecipeRating
              recipeId={recipe.id}
              myRating={myRatingValue}
              avg={recipe.ratingAvg}
              count={recipe.ratingCount}
            />
          </div>
        </div>
        <RecipeActions
          recipeId={recipe.id}
          isOwner={isOwner}
          initiallySaved={initiallySaved}
          recipe={{
            id: recipe.id,
            title: recipe.title,
            description: recipe.description,
            servings: recipe.servings,
            prepTimeMins: recipe.prepTimeMins,
            cookTimeMins: recipe.cookTimeMins,
            difficulty: recipe.difficulty,
            sourceUrl: recipe.sourceUrl,
            sourceType: recipe.sourceType,
            instructions: recipe.instructions,
            isPublic: recipe.isPublic,
            createdAt: recipe.createdAt.toISOString(),
            ingredients: recipe.ingredients.map((i) => ({
              rawInput: i.rawInput,
              unit: i.unit,
              caloriesPerServing: i.caloriesPerServing,
              proteinG: i.proteinG,
              carbsG: i.carbsG,
              fatG: i.fatG,
              sortOrder: i.sortOrder,
            })),
            recipeTags: recipe.recipeTags.map((rt) => ({ tag: { name: rt.tag.name } })),
            photos: recipe.photos.map((p) => ({ url: p.url, sortOrder: p.sortOrder })),
          }}
        />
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

      {/* Add to shopping list */}
      <div className="mb-6 print:hidden">
        <AddToShoppingListButton recipeId={recipe.id} />
      </div>

      {/* Nutrition */}
      {recipe.ingredients.some((i) => i.caloriesPerServing != null) && (
        <div className="mb-6">
          <MacroCard ingredients={recipe.ingredients} servings={recipe.servings} />
        </div>
      )}

      <SectionDivider />

      {/* Ingredients */}
      <section className="mb-8">
        <h2 className="font-display text-2xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>{t('ingredients')}</h2>
        <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {[...recipe.ingredients]
            .sort((a, b) => {
              const aSpice = isSpice(a.rawInput)
              const bSpice = isSpice(b.rawInput)
              if (aSpice === bSpice) return a.sortOrder - b.sortOrder
              return aSpice ? 1 : -1
            })
            .map((ing) => {
            const { quantity: parsedQty, name } = splitIngredient(ing.rawInput)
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

      {recipe.instructions && <SectionDivider />}

      {/* Instructions */}
      {recipe.instructions && (
        <section className="mb-8">
          <h2 className="font-display text-2xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>{t('instructions')}</h2>
          <div className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
            {recipe.instructions}
          </div>
        </section>
      )}

      <SectionDivider />

      <CommentSection
        recipeId={recipe.id}
        currentUserId={user!.id}
        initialComments={recipe.comments.map((c) => ({
          id: c.id,
          body: c.body,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          userId: c.userId,
          user: { id: c.user.id, displayName: c.user.displayName, email: c.user.email },
        }))}
      />
    </div>
  )
}
