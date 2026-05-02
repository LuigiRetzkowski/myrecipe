'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import MacroCard from './MacroCard'
import type { Ingredient } from '@/types'
import { useLanguage } from '@/context/LanguageContext'

interface ServingsAdjusterProps {
  defaultServings: number
  ingredients: Pick<Ingredient, 'caloriesPerServing' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'>[]
}

export default function ServingsAdjuster({ defaultServings, ingredients }: ServingsAdjusterProps) {
  const [servings, setServings] = useState(defaultServings)
  const { t } = useLanguage()

  const hasMacros = ingredients.some((i) => i.caloriesPerServing != null)

  return (
    <div className="mb-6 space-y-4">
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{t('servings')}:</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setServings((s) => Math.max(1, s - 1))}
            className="w-7 h-7 rounded-full border flex items-center justify-center transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            <Minus size={13} />
          </button>
          <span className="text-base font-semibold w-6 text-center" style={{ color: 'var(--text-primary)' }}>
            {servings}
          </span>
          <button
            onClick={() => setServings((s) => s + 1)}
            className="w-7 h-7 rounded-full border flex items-center justify-center transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            <Plus size={13} />
          </button>
        </div>
        {servings !== defaultServings && (
          <button
            onClick={() => setServings(defaultServings)}
            className="text-xs underline underline-offset-2"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('reset')}
          </button>
        )}
      </div>

      {hasMacros && (
        <MacroCard
          ingredients={ingredients}
          servings={defaultServings}
          adjustedServings={servings}
        />
      )}
    </div>
  )
}
