'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/context/LanguageContext'
import type { Lang } from '@/lib/i18n'

export default function LanguageToggle({ current }: { current: Lang }) {
  const [lang, setLangState] = useState<Lang>(current)
  const [saving, setSaving] = useState(false)
  const { setLang } = useLanguage()
  const router = useRouter()

  async function toggle(value: Lang) {
    setSaving(true)
    setLangState(value)
    setLang(value)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredLanguage: value }),
    })
    router.refresh()
    setSaving(false)
  }

  const labels: Record<Lang, string> = { en: 'English', de: 'Deutsch' }

  return (
    <div className="flex rounded-lg border overflow-hidden text-sm" style={{ borderColor: 'var(--border-strong)' }}>
      {(['en', 'de'] as const).map((v) => (
        <button
          key={v}
          onClick={() => toggle(v)}
          disabled={saving}
          className="px-4 py-1.5 font-medium transition-colors disabled:opacity-50"
          style={{
            backgroundColor: lang === v ? 'var(--accent)' : 'var(--bg-elevated)',
            color: lang === v ? 'white' : 'var(--text-secondary)',
          }}
        >
          {labels[v]}
        </button>
      ))}
    </div>
  )
}
