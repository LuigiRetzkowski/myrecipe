import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import NavBar from '@/components/layout/NavBar'
import { LanguageProvider } from '@/context/LanguageContext'
import type { Lang } from '@/lib/i18n'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/sign-in')

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  const lang = ((dbUser as any)?.preferredLanguage ?? 'en') as Lang

  return (
    <LanguageProvider initial={lang}>
      <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-base)' }}>
        <NavBar userId={user.id} email={user.email ?? ''} />
        <main className="max-w-6xl mx-auto px-4 py-8">
          {children}
        </main>
      </div>
    </LanguageProvider>
  )
}
