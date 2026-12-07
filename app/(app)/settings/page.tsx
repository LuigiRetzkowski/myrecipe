import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import UnitToggle from '@/components/settings/UnitToggle'
import LanguageToggle from '@/components/settings/LanguageToggle'
import ImportLanguageToggle from '@/components/settings/ImportLanguageToggle'
import ShoppingGroupByToggle from '@/components/settings/ShoppingGroupByToggle'
import ShowCustomTagsToggle from '@/components/settings/ShowCustomTagsToggle'
import ClearAllRecipesButton from '@/components/settings/ClearAllRecipesButton'
import ApiKeySettings from '@/components/settings/ApiKeySettings'
import McpConnectorSettings from '@/components/settings/McpConnectorSettings'
import type { Lang } from '@/lib/i18n'
import { serverT } from '@/lib/serverLang'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [dbUser, apiKey, mcpToken] = await Promise.all([
    prisma.user.findUnique({ where: { id: user!.id } }),
    prisma.userApiKey.findUnique({ where: { userId: user!.id }, select: { keyHint: true } }),
    // Fails until `prisma db push` has created the table; show "no key" then.
    prisma.userMcpToken.findUnique({ where: { userId: user!.id }, select: { tokenHint: true, lastUsedAt: true } }).catch(() => null),
  ])
  const preferredUnits = (dbUser?.preferredUnits ?? 'metric') as 'metric' | 'imperial'
  const preferredLanguage = (dbUser?.preferredLanguage ?? 'de') as Lang
  const importLanguage = (dbUser?.importLanguage ?? 'original') as 'original' | 'profile'
  const shoppingGroupBy = (dbUser?.shoppingGroupBy ?? 'ingredient') as 'ingredient' | 'recipe'
  const showCustomTags = dbUser?.showCustomTags ?? true
  const t = await serverT()

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="font-display text-3xl font-semibold tracking-tight mb-8" style={{ color: 'var(--text-primary)' }}>{t('settingsTitle')}</h1>

      <section className="card-organic border p-5 space-y-5" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('preferences')}</h2>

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

        <div className="flex items-center justify-between pt-2 border-t gap-4" style={{ borderColor: 'var(--border)' }}>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('groupingSetting')}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('groupingSettingDesc')}</p>
          </div>
          <ShoppingGroupByToggle current={shoppingGroupBy} />
        </div>

        <div className="flex items-center justify-between pt-2 border-t gap-4" style={{ borderColor: 'var(--border)' }}>
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('showCustomTags')}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('showCustomTagsDesc')}</p>
          </div>
          <ShowCustomTagsToggle current={showCustomTags} />
        </div>
      </section>

      <section className="card-organic border p-5 mt-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-lg font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>{t('apiKeyTitle')}</h2>
        <ApiKeySettings initial={{ hasKey: !!apiKey, keyHint: apiKey?.keyHint ?? null }} />
      </section>

      <section className="card-organic border p-5 mt-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-lg font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>{t('mcpTitle')}</h2>
        <McpConnectorSettings
          initial={{
            tokenHint: mcpToken?.tokenHint ?? null,
            lastUsedAt: mcpToken?.lastUsedAt ? mcpToken.lastUsedAt.toISOString() : null,
          }}
        />
      </section>

      <section className="card-organic border p-5 mt-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-lg font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>{t('account')}</h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{user?.email}</p>
      </section>

      <section className="card-organic border p-5 mt-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-lg font-semibold mb-1" style={{ color: 'var(--error, #ef4444)' }}>{t('dangerZone')}</h2>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>{t('dangerZoneDesc')}</p>
        <ClearAllRecipesButton />
      </section>
    </div>
  )
}
