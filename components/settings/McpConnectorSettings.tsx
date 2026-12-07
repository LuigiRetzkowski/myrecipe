'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/context/LanguageContext'

type Status = { tokenHint: string | null; lastUsedAt: string | null }

function CopyField({ label, value }: { label: string; value: string }) {
  const { t } = useLanguage()
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard blocked: the text is selectable, so the user can copy by hand.
    }
  }
  return (
    <div>
      <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-xs font-mono"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        />
        <button
          type="button"
          onClick={copy}
          className="rounded-lg px-3 py-2 text-xs font-medium border"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
        >
          {copied ? t('mcpCopied') : t('mcpCopy')}
        </button>
      </div>
    </div>
  )
}

export default function McpConnectorSettings({ initial }: { initial: Status }) {
  const { t } = useLanguage()
  const [status, setStatus] = useState<Status>(initial)
  const [newToken, setNewToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [origin, setOrigin] = useState('')

  useEffect(() => setOrigin(window.location.origin), [])
  const serverUrl = `${origin}/api/mcp`

  async function create() {
    if (status.tokenHint && !window.confirm(t('mcpReplaceConfirm'))) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/user/mcp-token', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.token) {
        setMessage({ kind: 'error', text: t('mcpError') })
        return
      }
      setNewToken(data.token)
      setStatus({ tokenHint: data.tokenHint, lastUsedAt: null })
    } finally {
      setBusy(false)
    }
  }

  async function revoke() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/user/mcp-token', { method: 'DELETE' })
      if (res.ok) {
        setStatus({ tokenHint: null, lastUsedAt: null })
        setNewToken(null)
        setMessage({ kind: 'ok', text: t('mcpRevoked') })
      } else {
        setMessage({ kind: 'error', text: t('mcpError') })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('mcpDesc')}</p>

      {origin && <CopyField label={t('mcpServerUrl')} value={serverUrl} />}

      <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
        {status.tokenHint
          ? `${t('mcpActive')} mrk_…${status.tokenHint} (${status.lastUsedAt
              ? `${t('mcpLastUsed')} ${new Date(status.lastUsedAt).toLocaleDateString()}`
              : t('mcpNever')})`
          : t('mcpNone')}
      </p>

      {newToken && (
        <div className="space-y-2 rounded-lg border p-3" style={{ borderColor: 'var(--accent)' }}>
          <p className="text-xs font-medium" style={{ color: 'var(--accent)' }}>{t('mcpCopyOnce')}</p>
          <CopyField label={t('mcpHeaderValue')} value={`Bearer ${newToken}`} />
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('mcpSetupSteps')}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={create}
          disabled={busy}
          className="rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {status.tokenHint ? t('mcpReplace') : t('mcpCreate')}
        </button>
        {status.tokenHint && (
          <button
            type="button"
            onClick={revoke}
            disabled={busy}
            className="text-xs underline disabled:opacity-50"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('mcpRevoke')}
          </button>
        )}
      </div>

      {message && (
        <p className="text-sm" style={{ color: message.kind === 'ok' ? 'var(--accent)' : 'var(--error, #ef4444)' }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
