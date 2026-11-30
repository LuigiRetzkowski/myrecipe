'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export default function SignUpPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // When Supabase email-confirmation is on, signUp returns no session and we
  // show a "check your inbox" panel instead of routing into the app.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    if (!data.session) {
      // Email-confirmation flow: no session yet, user must click link in mail.
      setPendingEmail(email)
      setLoading(false)
      return
    }

    // Direct sign-in (email-confirmation off): persist the chosen display name
    // and head into the app.
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName }),
    })
    router.push('/library')
    router.refresh()
  }

  if (pendingEmail) {
    return (
      <div className="card-organic p-8 shadow-sm border text-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
        >
          <Mail size={26} />
        </div>
        <h2 className="font-display text-2xl font-semibold tracking-tight mb-2" style={{ color: 'var(--text-primary)' }}>
          Check your inbox
        </h2>
        <p className="text-sm leading-relaxed mb-1" style={{ color: 'var(--text-secondary)' }}>
          We sent a confirmation link to
        </p>
        <p className="text-sm font-medium mb-4" style={{ color: 'var(--text-primary)' }}>
          {pendingEmail}
        </p>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Click the link in that email to activate your account, then come back and sign in.
        </p>
        <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>
          Don&apos;t see it? Check your spam folder, or wait a minute and try again.
        </p>
        <Link
          href="/sign-in"
          className="inline-block mt-6 text-sm font-medium"
          style={{ color: 'var(--accent)' }}
        >
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="card-organic p-8 shadow-sm border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
      <h2 className="font-display text-3xl font-semibold tracking-tight mb-6" style={{ color: 'var(--text-primary)' }}>Create your account</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
          />
        </div>

        {error && (
          <p className="text-sm" style={{ color: 'var(--error)' }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg text-sm font-medium text-white transition-colors disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="text-center text-sm mt-6" style={{ color: 'var(--text-secondary)' }}>
        Already have an account?{' '}
        <Link href="/sign-in" className="font-medium" style={{ color: 'var(--accent)' }}>
          Sign in
        </Link>
      </p>
    </div>
  )
}
