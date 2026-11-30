'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { User as UserIcon } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

interface UserHit {
  id: string
  displayName: string | null
}

// Search input + native <select> for sort, wrapped in a real form so Enter /
// the Search button still POST-as-GET-submit the same way as before. Adds:
// — debounced fetch to /api/users/search; matching users render below the
//   input; click → navigate to /library?user=[id], skipping the text-search
//   entirely so you go straight to that user's recipes.
// — autoComplete="off" so the browser stops offering email autofill.
export default function LibrarySearchBar({
  initialSearch,
  initialSort,
  preserveTag,
  preserveMine,
}: {
  initialSearch?: string
  initialSort?: string
  preserveTag?: string
  preserveMine?: boolean
}) {
  const router = useRouter()
  const { t } = useLanguage()
  const [value, setValue] = useState(initialSearch ?? '')
  const [hits, setHits] = useState<UserHit[]>([])
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  useEffect(() => {
    const q = value.trim()
    if (q.length < 1) { setHits([]); return }
    const ctrl = new AbortController()
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        if (res.ok) setHits(await res.json())
      } catch { /* aborted or offline — ignore */ }
    }, 180)
    return () => { clearTimeout(id); ctrl.abort() }
  }, [value])

  function pickUser(u: UserHit) {
    const sp = new URLSearchParams()
    sp.set('user', u.id)
    if (preserveTag) sp.set('tag', preserveTag)
    if (preserveMine) sp.set('mine', '1')
    if (initialSort && initialSort !== 'newest') sp.set('sort', initialSort)
    setOpen(false)
    setValue('')
    router.push(`/library?${sp.toString()}`)
  }

  return (
    <form className="flex gap-3 mb-5 flex-wrap relative">
      <div ref={containerRef} className="flex-1 min-w-48 relative">
        <input
          name="search"
          value={value}
          onChange={(e) => { setValue(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          autoComplete="off"
          placeholder={t('searchPlaceholder')}
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
        />
        {open && hits.length > 0 && (
          <ul
            className="absolute left-0 right-0 top-full mt-1 rounded-xl border shadow-lg py-1 z-50 text-sm overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
          >
            {hits.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => pickUser(u)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-[var(--bg-surface)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <UserIcon size={14} style={{ color: 'var(--text-muted)' }} />
                  <span>{u.displayName}</span>
                  <span className="ml-auto text-xs" style={{ color: 'var(--text-muted)' }}>{t('viewRecipes')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <select
        name="sort"
        defaultValue={initialSort ?? 'newest'}
        className="px-3 py-2 rounded-lg border text-sm outline-none"
        style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
      >
        <option value="newest">{t('newestFirst')}</option>
        <option value="oldest">{t('oldestFirst')}</option>
        <option value="title">{t('sortAZ')}</option>
        <option value="rating">{t('sortRating')}</option>
      </select>
      {/* Hidden inputs preserve the other filters across a text-search submit. */}
      {preserveTag && <input type="hidden" name="tag" value={preserveTag} />}
      {preserveMine && <input type="hidden" name="mine" value="1" />}
      <button
        type="submit"
        className="px-4 py-2 rounded-lg text-sm font-medium text-white"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        {t('search')}
      </button>
    </form>
  )
}
