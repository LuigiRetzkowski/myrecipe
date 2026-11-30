'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ShoppingCart, Check } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

export default function AddToShoppingListButton({ recipeId }: { recipeId: string }) {
  const { t } = useLanguage()
  const [state, setState] = useState<'idle' | 'loading' | 'added' | 'error'>('idle')

  async function handleAdd() {
    setState('loading')
    try {
      const res = await fetch('/api/shopping-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId }),
      })
      if (!res.ok) throw new Error()
      setState('added')
      // Auto-reset so the user can add again on the same page
      setTimeout(() => setState('idle'), 4000)
    } catch {
      setState('error')
      setTimeout(() => setState('idle'), 3000)
    }
  }

  if (state === 'added') {
    return (
      <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium" style={{ borderColor: 'var(--accent)', color: 'var(--accent)', backgroundColor: 'var(--accent-subtle)' }}>
        <Check size={15} />
        <span>{t('addedToShoppingList')}</span>
        <Link href="/shopping-list" className="underline underline-offset-2">
          {t('viewShoppingList')}
        </Link>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={state === 'loading'}
      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-colors disabled:opacity-50"
      style={{ backgroundColor: 'var(--accent)' }}
    >
      <ShoppingCart size={15} />
      {state === 'loading' ? t('addingToShoppingList') : t('addToShoppingList')}
    </button>
  )
}
