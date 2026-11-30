'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Check, X } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

// Inline edit for the user's display name. Clicking the pencil swaps the
// title for an input + save/cancel; commits via PATCH /api/user, then refreshes
// the route so all server-rendered places (comments, profile header) see it.
export default function DisplayNameEditor({
  initialName,
  fallback,
}: {
  initialName: string | null
  fallback: string // shown when no name set, e.g. email-prefix
}) {
  const { t } = useLanguage()
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(initialName ?? '')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)

  async function commit() {
    const trimmed = value.trim()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/user', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: trimmed === '' ? null : trimmed }),
      })
      if (res.ok) {
        setName(trimmed === '' ? null : trimmed)
        setEditing(false)
        // Re-fetch server components so comments etc. show the new name.
        router.refresh()
      } else if (res.status === 409) {
        setError(t('displayNameTaken'))
      } else {
        setError(t('genericError'))
      }
    } finally {
      setSaving(false)
    }
  }

  function cancel() {
    setValue(name ?? '')
    setEditing(false)
    setError(null)
  }

  if (editing) {
    return (
      <div>
        <div className="flex items-center gap-2">
          <input
            autoFocus
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(null) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commit() }
              if (e.key === 'Escape') { e.preventDefault(); cancel() }
            }}
            maxLength={50}
            placeholder={fallback}
            className="font-display text-3xl font-semibold tracking-tight px-2 py-0.5 rounded-lg border outline-none w-full max-w-xs"
            style={{ borderColor: error ? 'var(--error, #ef4444)' : 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={commit}
            disabled={saving}
            className="p-1.5 rounded-lg text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-label={t('save')}
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={cancel}
            className="p-1.5 rounded-lg border"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            aria-label={t('cancel')}
          >
            <X size={14} />
          </button>
        </div>
        {error && (
          <p className="text-xs mt-1.5" style={{ color: 'var(--error, #ef4444)' }}>{error}</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <h1 className="font-display text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
        {name ?? fallback}
      </h1>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="p-1.5 rounded-lg"
        style={{ color: 'var(--text-muted)' }}
        aria-label={t('edit')}
      >
        <Pencil size={14} />
      </button>
    </div>
  )
}
