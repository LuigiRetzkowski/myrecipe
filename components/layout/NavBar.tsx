'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Plus, BookOpen, User, LogOut, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '@/context/LanguageContext'

export default function NavBar({ email }: { email: string }) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const { t } = useLanguage()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <nav
      className="sticky top-0 z-40 border-b px-4"
      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
    >
      <div className="max-w-6xl mx-auto h-14 flex items-center justify-between">
        <Link
          href="/library"
          className="font-display text-2xl font-semibold tracking-tight"
          style={{ color: 'var(--accent)' }}
        >
          MyRecipe
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/shopping-list"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            title={t('shoppingList')}
          >
            <ShoppingCart size={16} />
            <span className="hidden sm:inline">{t('shoppingList')}</span>
          </Link>

          <Link
            href="/recipes/new"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Plus size={16} />
            {t('newRecipe')}
          </Link>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="w-8 h-8 rounded-full flex items-center justify-center border text-sm font-medium transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              {email[0]?.toUpperCase() ?? '?'}
            </button>

            {menuOpen && (
              <div
                className="absolute right-0 top-10 w-48 rounded-xl border shadow-lg py-1 z-50"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
              >
                <p className="px-3 py-2 text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {email}
                </p>
                <hr style={{ borderColor: 'var(--border)' }} />
                <Link
                  href="/profile"
                  className="flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ color: 'var(--text-primary)' }}
                  onClick={() => setMenuOpen(false)}
                >
                  <User size={14} /> {t('profile')}
                </Link>
                <Link
                  href="/settings"
                  className="flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ color: 'var(--text-primary)' }}
                  onClick={() => setMenuOpen(false)}
                >
                  <BookOpen size={14} /> {t('settings')}
                </Link>
                <hr style={{ borderColor: 'var(--border)' }} />
                <button
                  onClick={signOut}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ color: 'var(--error)' }}
                >
                  <LogOut size={14} /> {t('signOut')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
