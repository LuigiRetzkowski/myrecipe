'use client'

import { useState } from 'react'

export default function ShowCustomTagsToggle({ current }: { current: boolean }) {
  const [enabled, setEnabled] = useState(current)
  const [saving, setSaving] = useState(false)

  async function toggle(next: boolean) {
    setSaving(true)
    setEnabled(next)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showCustomTags: next }),
    })
    setSaving(false)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => toggle(!enabled)}
      disabled={saving}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50"
      style={{ backgroundColor: enabled ? 'var(--accent)' : 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
    >
      <span
        className="inline-block h-4 w-4 rounded-full bg-white transition-transform shadow"
        style={{ transform: enabled ? 'translateX(22px)' : 'translateX(4px)' }}
      />
    </button>
  )
}
