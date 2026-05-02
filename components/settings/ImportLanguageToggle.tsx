'use client'

import { useState } from 'react'
import { useLanguage } from '@/context/LanguageContext'

type ImportLang = 'original' | 'profile'

export default function ImportLanguageToggle({ current }: { current: ImportLang }) {
  const [value, setValue] = useState<ImportLang>(current)
  const [saving, setSaving] = useState(false)
  const { t } = useLanguage()

  async function toggle(v: ImportLang) {
    setSaving(true)
    setValue(v)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ importLanguage: v }),
    })
    setSaving(false)
  }

  return (
    <div className="flex shrink-0 rounded-lg border overflow-hidden text-sm" style={{ borderColor: 'var(--border-strong)' }}>
      {(['original', 'profile'] as const).map((v) => (
        <button
          key={v}
          onClick={() => toggle(v)}
          disabled={saving}
          className="px-3 py-1.5 font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          style={{
            backgroundColor: value === v ? 'var(--accent)' : 'var(--bg-elevated)',
            color: value === v ? 'white' : 'var(--text-secondary)',
          }}
        >
          {v === 'original' ? t('importOriginal') : t('importTranslate')}
        </button>
      ))}
    </div>
  )
}
