import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ensureUser } from '@/lib/ensureUser'
import NavBar from '@/components/layout/NavBar'
import { LanguageProvider } from '@/context/LanguageContext'
import type { Lang } from '@/lib/i18n'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/sign-in')

  // Creates the users row on the first visit, so a new account has its
  // display name before it uploads or comments on anything.
  const dbUser = await ensureUser(user)
  const lang = (dbUser.preferredLanguage ?? 'de') as Lang

  return (
    <LanguageProvider initial={lang}>
      <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-base)' }}>
        <NavBar email={user.email ?? ''} />
        <main className="max-w-6xl mx-auto px-4 py-8">
          {children}
        </main>
      </div>
    </LanguageProvider>
  )
}
