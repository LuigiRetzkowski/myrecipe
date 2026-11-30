'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

export default function ClearAllRecipesButton() {
  const router = useRouter()
  const { t } = useLanguage()
  const [confirming, setConfirming] = useState(false)
  const [working, setWorking] = useState(false)
  const [done, setDone] = useState<{ count: number; files: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function clearAll() {
    setWorking(true)
    setError(null)
    try {
      const res = await fetch('/api/recipes', { method: 'DELETE' })
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      setDone({ count: data.deletedCount ?? 0, files: data.deletedFiles ?? 0 })
      setConfirming(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setWorking(false)
    }
  }

  if (done) {
    const msg = t('clearAllDone')
      .replace('{count}', String(done.count))
      .replace('{files}', String(done.files))
    return (
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{msg}</p>
    )
  }

  return (
    <div className="space-y-2">
      {!confirming ? (
        <button
          onClick={() => setConfirming(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--error, #ef4444)' }}
        >
          <Trash2 size={14} /> {t('clearAllRecipes')}
        </button>
      ) : (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('clearAllConfirm')}
          </span>
          <button
            onClick={clearAll}
            disabled={working}
            className="px-3 py-1.5 rounded-lg text-sm font-medium text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--error, #ef4444)' }}
          >
            {working ? '…' : t('confirmDeleteAll')}
          </button>
          <button
            onClick={() => setConfirming(false)}
            disabled={working}
            className="px-3 py-1.5 rounded-lg border text-sm font-medium"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            {t('cancel')}
          </button>
        </div>
      )}
      {error && <p className="text-xs" style={{ color: 'var(--error, #ef4444)' }}>{error}</p>}
    </div>
  )
}
