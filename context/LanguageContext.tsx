'use client'

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { translations, type Lang, type TranslationKey } from '@/lib/i18n'

interface LanguageContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: TranslationKey) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'de',
  setLang: () => {},
  t: (key) => {
    const val = translations.de[key]
    return typeof val === 'string' ? val : String(val)
  },
})

export function LanguageProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)

  useEffect(() => {
    const stored = localStorage.getItem('lang') as Lang | null
    if (stored === 'en' || stored === 'de') setLangState(stored)
  }, [])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    localStorage.setItem('lang', l)
    // Set cookie so server components can read it
    document.cookie = `lang=${l};path=/;max-age=31536000`
  }, [])

  const t = useCallback((key: TranslationKey) => {
    const val = translations[lang][key] ?? translations.en[key]
    return typeof val === 'string' ? val : String(val)
  }, [lang])

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  return useContext(LanguageContext)
}
