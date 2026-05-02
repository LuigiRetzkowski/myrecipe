import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import UnitToggle from '@/components/settings/UnitToggle'
import LanguageToggle from '@/components/settings/LanguageToggle'
import ImportLanguageToggle from '@/components/settings/ImportLanguageToggle'
import type { Lang } from '@/lib/i18n'
import { serverT } from '@/lib/serverLang'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const dbUser = await prisma.user.findUnique({ where: { id: user!.id } })
  const preferredUnits = (dbUser?.preferredUnits ?? 'metric') as 'metric' | 'imperial'
  const preferredLanguage = (((dbUser as any)?.preferredLanguage) ?? 'en') as Lang
  const importLanguage = ((dbUser as any)?.importLanguage ?? 'original') as 'original' | 'profile'
  const t = await serverT()

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-8" style={{ color: 'var(--text-primary)' }}>{t('settingsTitle')}</h1>

      <section className="rounded-xl border p-5 space-y-5" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{t('preferences')}</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('unitSystem')}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {t('unitSystemDesc')}
            </p>
          </div>
          <UnitToggle current={preferredUnits} />
        </div>

        <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('language')}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('languageDesc')}</p>
          </div>
          <LanguageToggle current={preferredLanguage} />
        </div>

        <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('importLanguageSetting')}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('importLanguageDesc')}</p>
          </div>
          <ImportLanguageToggle current={importLanguage} />
        </div>
      </section>

      <section className="rounded-xl border p-5 mt-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide mb-4" style={{ color: 'var(--text-muted)' }}>{t('account')}</h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{user?.email}</p>
      </section>
    </div>
  )
}
