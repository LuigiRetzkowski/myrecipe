'use client'

import { useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import MacroCard from '@/components/recipe/MacroCard'
import SectionDivider from '@/components/layout/SectionDivider'
import { splitIngredient, isSpice, pluralizeUnit } from '@/lib/utils'
import { parseAmount, scaleQuantityLabel } from '@/lib/scale'
import { useLanguage } from '@/context/LanguageContext'

export interface ScalableIngredient {
  id: string
  rawInput: string
  unit: string | null
  sortOrder: number
  caloriesPerServing: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
}

const NUMBER_ONLY = /^[\d\s/.,½¼¾⅓⅔⅛]+$/

// Builds the quantity badge text for one ingredient at the chosen servings.
function displayQuantity(ing: ScalableIngredient, factor: number): string {
  const { quantity: parsedQty } = splitIngredient(ing.rawInput)
  if (!parsedQty) return ''
  const scaled = scaleQuantityLabel(parsedQty, factor)
  // A bare number ("3") gets the stored unit appended
  if (NUMBER_ONLY.test(scaled.trim()) && ing.unit) {
    const n = parseAmount(scaled.trim()) ?? 0
    return `${scaled.trim()} ${pluralizeUnit(ing.unit, n)}`
  }
  // Pluralize a unit inside the label ("1 Dose" → "2 Dosen")
  return scaled.replace(
    /^([\d\s/.,½¼¾⅓⅔⅛]+)\s*([a-zA-ZäöüÄÖÜß]+)(.*)/,
    (_, num: string, unit: string, rest: string) =>
      `${num.trim()} ${pluralizeUnit(unit, parseAmount(num.trim()) ?? 0)}${rest}`
  )
}

export default function ScalableIngredients({ ingredients, servings }: { ingredients: ScalableIngredient[]; servings: number }) {
  const { t } = useLanguage()
  const base = Math.max(1, servings)
  const [target, setTarget] = useState(base)
  const factor = target / base
  const hasNutrition = ingredients.some((i) => i.caloriesPerServing != null)

  const sorted = [...ingredients].sort((a, b) => {
    const aSpice = isSpice(a.rawInput)
    const bSpice = isSpice(b.rawInput)
    if (aSpice === bSpice) return a.sortOrder - b.sortOrder
    return aSpice ? 1 : -1
  })

  return (
    <>
      {hasNutrition && (
        <div className="mb-6">
          <MacroCard ingredients={ingredients} servings={base} adjustedServings={target} />
        </div>
      )}

      <SectionDivider />

      <section className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>{t('ingredients')}</h2>
          <div className="flex items-center gap-2 print:hidden" aria-label={t('adjustServings')}>
            <button
              type="button"
              onClick={() => setTarget((n) => Math.max(1, n - 1))}
              disabled={target <= 1}
              className="p-2.5 rounded-lg border disabled:opacity-40"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              aria-label="−1"
            >
              <Minus size={14} />
            </button>
            <span className="min-w-[6.5rem] text-center text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {target} {target === 1 ? t('serving') : t('servings')}
            </span>
            <button
              type="button"
              onClick={() => setTarget((n) => Math.min(99, n + 1))}
              className="p-2.5 rounded-lg border"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              aria-label="+1"
            >
              <Plus size={14} />
            </button>
            {target !== base && (
              <button
                type="button"
                onClick={() => setTarget(base)}
                className="p-2.5 rounded-lg"
                style={{ color: 'var(--text-muted)' }}
                title={t('resetServings')}
                aria-label={t('resetServings')}
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>

        <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {sorted.map((ing) => {
            const { name } = splitIngredient(ing.rawInput)
            const quantity = displayQuantity(ing, factor)
            return (
              <li key={ing.id} className="flex items-center gap-3 py-3">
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

                <span className="flex-1 text-sm capitalize" style={{ color: 'var(--text-primary)' }}>
                  {name}
                </span>

                {/* kcal for the full amount at the chosen servings */}
                {ing.caloriesPerServing != null && (
                  <span
                    className="shrink-0 text-xs font-medium px-2 py-1 rounded-lg"
                    style={{ backgroundColor: '#F9731618', color: 'var(--macro-calories)' }}
                  >
                    {Math.round(ing.caloriesPerServing * target)} kcal
                  </span>
                )}
              </li>
            )
          })}
        </ul>

        {target !== base && (
          <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('scaledNote')} {base} {base === 1 ? t('serving') : t('servings')}.
          </p>
        )}
      </section>
    </>
  )
}
