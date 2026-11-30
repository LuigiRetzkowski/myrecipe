'use client'

import { useState } from 'react'
import { useLanguage } from '@/context/LanguageContext'

type GroupBy = 'ingredient' | 'recipe'

export default function ShoppingGroupByToggle({ current }: { current: GroupBy }) {
  const { t } = useLanguage()
  const [value, setValue] = useState<GroupBy>(current)
  const [saving, setSaving] = useState(false)

  async function change(v: GroupBy) {
    setSaving(true)
    setValue(v)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shoppingGroupBy: v }),
    })
    setSaving(false)
  }

  return (
    <div className="flex rounded-lg border overflow-hidden text-sm" style={{ borderColor: 'var(--border-strong)' }}>
      {(['ingredient', 'recipe'] as const).map((v) => (
        <button
          key={v}
          onClick={() => change(v)}
          disabled={saving}
          className="px-4 py-1.5 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          style={{
            backgroundColor: value === v ? 'var(--accent)' : 'var(--bg-surface)',
            color: value === v ? 'white' : 'var(--text-secondary)',
          }}
        >
          {v === 'ingredient' ? t('groupByIngredient') : t('groupByRecipe')}
        </button>
      ))}
    </div>
  )
}
