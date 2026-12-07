'use client'

import { useState } from 'react'
import { useLanguage } from '@/context/LanguageContext'
import type { TranslationKey } from '@/lib/i18n'

type Status = { hasKey: boolean; keyHint: string | null }

const ERROR_KEYS: Record<string, TranslationKey> = {
  invalidFormat: 'apiKeyErrorFormat',
  rejected: 'apiKeyErrorRejected',
  checkFailed: 'apiKeyErrorCheck',
  encryptionNotConfigured: 'apiKeyErrorServer',
}

export default function ApiKeySettings({ initial }: { initial: Status }) {
  const { t } = useLanguage()
  const [status, setStatus] = useState<Status>(initial)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function save() {
    if (!value.trim()) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/user/api-key', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: value.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ kind: 'error', text: t(ERROR_KEYS[data.error] ?? 'apiKeyErrorCheck') })
        return
      }
      setStatus({ hasKey: true, keyHint: data.keyHint })
      setValue('')
      setMessage({ kind: 'ok', text: t('apiKeySaved') })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/user/api-key', { method: 'DELETE' })
      if (res.ok) {
        setStatus({ hasKey: false, keyHint: null })
        setMessage({ kind: 'ok', text: t('apiKeyRemoved') })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        {t('apiKeyDesc')}{' '}
        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="underline">
          console.anthropic.com
        </a>
      </p>

      <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
        {status.hasKey ? `${t('apiKeyActive')} sk-ant-…${status.keyHint}` : t('apiKeyNone')}
      </p>

      <div className="flex gap-2">
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="sk-ant-…"
          className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-sm"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        />
        <button
          type="button"
          onClick={save}
          disabled={busy || !value.trim()}
          className="rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {busy ? t('apiKeyChecking') : status.hasKey ? t('apiKeyReplace') : t('apiKeySave')}
        </button>
      </div>

      {status.hasKey && (
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="text-xs underline disabled:opacity-50"
          style={{ color: 'var(--text-muted)' }}
        >
          {t('apiKeyRemove')}
        </button>
      )}

      {message && (
        <p className="text-sm" style={{ color: message.kind === 'ok' ? 'var(--accent)' : 'var(--error, #ef4444)' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
