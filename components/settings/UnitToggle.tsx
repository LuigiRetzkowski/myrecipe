'use client'

import { useState } from 'react'

export default function UnitToggle({ current }: { current: 'metric' | 'imperial' }) {
  const [units, setUnits] = useState(current)
  const [saving, setSaving] = useState(false)

  async function toggle(value: 'metric' | 'imperial') {
    setSaving(true)
    setUnits(value)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preferredUnits: value }),
    })
    setSaving(false)
  }

  return (
    <div className="flex rounded-lg border overflow-hidden text-sm" style={{ borderColor: 'var(--border-strong)' }}>
      {(['metric', 'imperial'] as const).map((v) => (
        <button
          key={v}
          onClick={() => toggle(v)}
          disabled={saving}
          className="px-4 py-1.5 font-medium transition-colors capitalize disabled:opacity-50"
          style={{
            backgroundColor: units === v ? 'var(--accent)' : 'var(--bg-elevated)',
            color: units === v ? 'white' : 'var(--text-secondary)',
          }}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
