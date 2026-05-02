import { cookies } from 'next/headers'
import { getT, type Lang } from './i18n'

export async function serverT() {
  const store = await cookies()
  const lang = (store.get('lang')?.value ?? 'en') as Lang
  return getT(lang)
}
