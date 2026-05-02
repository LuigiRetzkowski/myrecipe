'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Pencil, Trash2 } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

export default function RecipeActions({ recipeId }: { recipeId: string }) {
  const router = useRouter()
  const { t } = useLanguage()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    await fetch(`/api/recipes/${recipeId}`, { method: 'DELETE' })
    router.push('/library')
    router.refresh()
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('deleteConfirm')}</span>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="px-3 py-1.5 rounded-lg text-sm font-medium text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--error, #ef4444)' }}
        >
          {deleting ? '…' : t('delete')}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="px-3 py-1.5 rounded-lg border text-sm font-medium"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
        >
          {t('cancel')}
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 shrink-0">
      <Link
        href={`/recipes/${recipeId}/edit`}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
        style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
      >
        <Pencil size={14} /> {t('edit')}
      </Link>
      <button
        onClick={() => setConfirming(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
        style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}
