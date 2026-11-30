'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

// Combined rating widget: shows the public average + count read-only,
// and lets the current user set/change/clear their personal rating below.
// Persisted to /api/recipes/[id]/ratings PUT, response includes the
// recomputed aggregates so the UI stays in sync without a refetch.
export default function RecipeRating({
  recipeId,
  myRating,
  avg,
  count,
  size = 22,
}: {
  recipeId: string
  myRating: number | null
  avg: number | null
  count: number
  size?: number
}) {
  const { t } = useLanguage()
  const [rating, setRating] = useState<number | null>(myRating)
  const [averageDisplay, setAverageDisplay] = useState<{ avg: number | null; count: number }>({ avg, count })
  const [hovered, setHovered] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  const display = hovered ?? rating ?? 0

  async function setTo(value: number | null) {
    setSaving(true)
    setRating(value)
    try {
      const res = await fetch(`/api/recipes/${recipeId}/ratings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      })
      if (res.ok) {
        const data = await res.json()
        setAverageDisplay({ avg: data.ratingAvg, count: data.ratingCount })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 print:hidden">
      {/* Aggregate read-out: only when there's at least one rating */}
      {averageDisplay.count > 0 && (
        <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-0.5" style={{ color: '#F59E0B' }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={12}
                fill={averageDisplay.avg != null && n <= Math.round(averageDisplay.avg) ? '#F59E0B' : 'transparent'}
                strokeWidth={1.5}
              />
            ))}
          </span>
          <span>
            Ø {averageDisplay.avg?.toFixed(1)} · {averageDisplay.count} {averageDisplay.count === 1 ? t('ratingSingular') : t('ratingPlural')}
          </span>
        </div>
      )}

      {/* Interactive personal rating */}
      <div
        className="inline-flex items-center gap-2"
        onMouseLeave={() => setHovered(null)}
      >
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {t('yourRating')}:
        </span>
        <div role="radiogroup" aria-label={t('yourRating')} className="inline-flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => {
            const filled = n <= display
            return (
              <button
                key={n}
                type="button"
                disabled={saving}
                onMouseEnter={() => setHovered(n)}
                onClick={() => setTo(rating === n ? null : n)}
                className="p-0.5 disabled:opacity-50 transition-transform hover:scale-110"
                style={{ color: filled ? '#F59E0B' : 'var(--text-muted)' }}
                aria-label={`${n} star${n === 1 ? '' : 's'}`}
                role="radio"
                aria-checked={rating === n}
              >
                <Star size={size} fill={filled ? '#F59E0B' : 'transparent'} strokeWidth={1.5} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
