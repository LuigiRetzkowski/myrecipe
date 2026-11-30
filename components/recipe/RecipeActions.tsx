'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Pencil, Trash2, Download, FileText, Printer, FileJson, Check, Bookmark, BookmarkCheck, Copy } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import { recipeToMarkdown, recipeToSingleExport, slugifyFilename } from '@/lib/recipeExport'

// The shape mirrors what `recipeToMarkdown` / `recipeToSingleExport` accept.
// Using a structural type rather than a Prisma import keeps this client
// component free of server-only types.
interface RecipeForExport {
  id: string
  title: string
  description: string | null
  servings: number
  prepTimeMins: number | null
  cookTimeMins: number | null
  difficulty: string | null
  sourceUrl: string | null
  sourceType: string | null
  instructions: string | null
  isPublic: boolean
  createdAt: string
  ingredients: Array<{
    rawInput: string
    unit: string | null
    caloriesPerServing: number | null
    proteinG: number | null
    carbsG: number | null
    fatG: number | null
    sortOrder: number
  }>
  recipeTags: Array<{ tag: { name: string } }>
  photos?: Array<{ url: string; sortOrder: number }>
}

export default function RecipeActions({
  recipeId,
  recipe,
  isOwner = true,
  initiallySaved = false,
}: {
  recipeId: string
  recipe?: RecipeForExport
  isOwner?: boolean
  initiallySaved?: boolean
}) {
  const router = useRouter()
  const { t } = useLanguage()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(initiallySaved)
  const [savingToggle, setSavingToggle] = useState(false)
  const [forking, setForking] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  async function toggleSaved() {
    if (savingToggle) return
    const next = !saved
    setSavingToggle(true)
    setSaved(next) // optimistic
    try {
      const res = await fetch(`/api/recipes/${recipeId}/save`, {
        method: next ? 'POST' : 'DELETE',
      })
      if (!res.ok) setSaved(!next) // rollback
      else router.refresh()
    } finally {
      setSavingToggle(false)
    }
  }

  async function forkAndEdit() {
    if (forking) return
    if (!confirm(t('forkConfirm'))) return
    setForking(true)
    try {
      const res = await fetch(`/api/recipes/${recipeId}/fork`, { method: 'POST' })
      if (!res.ok) { setForking(false); return }
      const { recipeId: newId } = await res.json()
      router.push(`/recipes/${newId}/edit`)
    } catch {
      setForking(false)
    }
  }

  useEffect(() => {
    if (!exportOpen) return
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setExportOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [exportOpen])

  async function handleDelete() {
    setDeleting(true)
    await fetch(`/api/recipes/${recipeId}`, { method: 'DELETE' })
    router.push('/library')
    router.refresh()
  }

  async function copyMarkdown() {
    if (!recipe) return
    const md = recipeToMarkdown(recipe)
    await navigator.clipboard.writeText(md)
    setCopied(true)
    setTimeout(() => { setCopied(false); setExportOpen(false) }, 1200)
  }

  function downloadJson() {
    if (!recipe) return
    const data = recipeToSingleExport(recipe)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slugifyFilename(recipe.title)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  function printRecipe() {
    setExportOpen(false)
    // Defer so the dropdown closes before the print preview opens
    setTimeout(() => window.print(), 100)
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-2 shrink-0 print:hidden">
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('deleteConfirm')}</span>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="px-3 py-1.5 rounded-lg text-sm font-medium text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--error, #ef4444)' }}
        >
          {deleting ? '…' : t('delete')}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="px-3 py-1.5 rounded-lg border text-sm font-medium"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
        >
          {t('cancel')}
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 shrink-0 print:hidden">
      {isOwner ? (
        <Link
          href={`/recipes/${recipeId}/edit`}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
        >
          <Pencil size={14} /> {t('edit')}
        </Link>
      ) : (
        <>
          <button
            onClick={toggleSaved}
            disabled={savingToggle}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors disabled:opacity-50"
            style={{
              borderColor: saved ? 'var(--accent)' : 'var(--border-strong)',
              backgroundColor: saved ? 'var(--accent-subtle)' : 'transparent',
              color: saved ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
            {saved ? t('saved') : t('saveBookmark')}
          </button>
          <button
            onClick={forkAndEdit}
            disabled={forking}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors disabled:opacity-50"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            title={t('forkTooltip')}
          >
            <Copy size={14} /> {forking ? '…' : t('makeMyCopy')}
          </button>
        </>
      )}

      {recipe && (
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setExportOpen((o) => !o)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
            aria-label={t('export')}
          >
            <Download size={14} />
          </button>
          {exportOpen && (
            <div
              className="absolute right-0 top-10 w-56 rounded-xl border shadow-lg py-1 z-50 text-sm"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
            >
              <button
                onClick={copyMarkdown}
                className="w-full flex items-center gap-2 px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                style={{ color: 'var(--text-primary)' }}
              >
                {copied ? <Check size={14} style={{ color: 'var(--accent)' }} /> : <FileText size={14} />}
                <span>{copied ? t('copied') : t('exportCopyMarkdown')}</span>
              </button>
              <button
                onClick={printRecipe}
                className="w-full flex items-center gap-2 px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                style={{ color: 'var(--text-primary)' }}
              >
                <Printer size={14} />
                <span>{t('exportPrint')}</span>
              </button>
              <button
                onClick={downloadJson}
                className="w-full flex items-center gap-2 px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                style={{ color: 'var(--text-primary)' }}
              >
                <FileJson size={14} />
                <span>{t('exportDownloadJson')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {isOwner && (
        <button
          onClick={() => setConfirming(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
          aria-label={t('delete')}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  )
}
