'use client'

import { useState } from 'react'
import { sumMacros, formatMacro } from '@/lib/utils'
import { useLanguage } from '@/context/LanguageContext'
import type { Ingredient } from '@/types'

interface MacroCardProps {
  ingredients: Pick<Ingredient, 'caloriesPerServing' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'>[]
  servings: number
  adjustedServings?: number
}

export default function MacroCard({ ingredients, servings, adjustedServings }: MacroCardProps) {
  const [view, setView] = useState<'per-serving' | 'total'>('per-serving')
  const { t } = useLanguage()
  const effectiveServings = adjustedServings ?? servings
  const { perServing, total } = sumMacros(ingredients, effectiveServings)
  const data = view === 'per-serving' ? perServing : total

  const macros = [
    { label: t('calories'), value: formatMacro(data.calories, ' kcal'), color: 'var(--macro-calories)' },
    { label: t('protein'), value: formatMacro(data.protein), color: 'var(--macro-protein)' },
    { label: t('carbs'), value: formatMacro(data.carbs), color: 'var(--macro-carbs)' },
    { label: t('fat'), value: formatMacro(data.fat), color: 'var(--macro-fat)' },
  ]

  return (
    <div className="rounded-xl border p-4" style={{ backgroundColor: 'var(--accent-subtle)', borderColor: 'var(--border)' }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{t('nutrition')}</h3>
        <div className="flex rounded-lg border overflow-hidden text-xs" style={{ borderColor: 'var(--border-strong)' }}>
          {(['per-serving', 'total'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="px-3 py-1.5 font-medium transition-colors"
              style={{
                backgroundColor: view === v ? 'var(--accent)' : 'var(--bg-elevated)',
                color: view === v ? 'white' : 'var(--text-secondary)',
              }}
            >
              {v === 'per-serving' ? t('perServing') : t('total')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {macros.map((m) => (
          <div key={m.label} className="text-center">
            <p className="text-xl font-bold" style={{ color: m.color }}>{m.value}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{m.label}</p>
          </div>
        ))}
      </div>

      {data.fiber > 0 && (
        <p className="text-xs mt-3 text-center" style={{ color: 'var(--text-muted)' }}>
          {t('fiber')}: {formatMacro(data.fiber)}
        </p>
      )}
    </div>
  )
}
