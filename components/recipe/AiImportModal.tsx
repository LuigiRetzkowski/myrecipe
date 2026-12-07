'use client'

import { useState } from 'react'
import { X, Sparkles, Loader, ImagePlus, FileText } from 'lucide-react'
import type { ImportedRecipeDraft } from '@/types'
import { useLanguage } from '@/context/LanguageContext'
import { shrinkImage } from '@/lib/resizeImage'
import { translations } from '@/lib/i18n'

interface AiImportModalProps {
  onImport: (draft: ImportedRecipeDraft) => void
  onClose: () => void
}

type Mode = 'text' | 'image'

export default function AiImportModal({ onImport, onClose }: AiImportModalProps) {
  const [mode, setMode] = useState<Mode>('image')
  const [raw, setRaw] = useState('')
  const [images, setImages] = useState<Array<{ file: File; preview: string }>>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t, lang } = useLanguage()

  function addImages(files: File[]) {
    const valid = files.filter(f => f.type.startsWith('image/'))
    setImages(prev => [...prev, ...valid.map(file => ({ file, preview: URL.createObjectURL(file) }))])
  }

  function handleImageDrop(e: React.DragEvent) {
    e.preventDefault()
    addImages(Array.from(e.dataTransfer.files))
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) addImages(Array.from(e.target.files))
  }

  function removeImage(index: number) {
    setImages(prev => prev.filter((_, i) => i !== index))
  }

  async function handleImport() {
    setLoading(true)
    setError(null)

    try {
      let res: Response

      if (mode === 'image' && images.length > 0) {
        const fd = new FormData()
        const shrunk = await Promise.all(images.slice(0, 8).map(({ file }) => shrinkImage(file)))
        shrunk.forEach((file) => fd.append('images', file))
        res = await fetch('/api/import-ai', { method: 'POST', body: fd })
      } else {
        if (!raw.trim()) { setLoading(false); return }
        res = await fetch('/api/import-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw }),
        })
      }

      const text = await res.text()
      if (!text) throw new Error('Server returned an empty response — try again')
      const data = JSON.parse(text)
      if (!res.ok) throw new Error(data.error ?? 'Import failed')
      onImport(data)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = mode === 'text' ? raw.trim().length > 0 : images.length > 0
  const importNPages = translations[lang].importNPages as (n: number) => string

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/40">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto card-organic border shadow-xl" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Sparkles size={18} style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>{t('importWithAiTitle')}</h2>
          </div>
          <button onClick={onClose} className="p-2 -m-2" style={{ color: 'var(--text-muted)' }} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
          {([['image', t('photosTab'), ImagePlus], ['text', t('pasteTextTab'), FileText]] as const).map(([m, label, Icon]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className="flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors"
              style={{
                borderColor: mode === m ? 'var(--accent)' : 'transparent',
                color: mode === m ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {mode === 'text' ? (
            <>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('pasteDesc')}</p>
              <textarea
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                placeholder={t('pastePlaceholder')}
                rows={10}
                className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none resize-none font-mono"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
              />
            </>
          ) : (
            <>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('photosDesc')}</p>

              {images.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {images.map((img, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                      <img src={img.preview} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
                      >×</button>
                      <span className="absolute bottom-1 left-1 text-white text-xs font-medium" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                        {i + 1}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <label
                onDrop={handleImageDrop}
                onDragOver={(e) => e.preventDefault()}
                className="flex flex-col items-center justify-center w-full py-8 rounded-xl border-2 border-dashed cursor-pointer transition-colors"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
              >
                <ImagePlus size={28} className="mb-2" style={{ color: 'var(--text-muted)' }} />
                <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {images.length > 0 ? t('addMorePages') : t('dropOrUpload')}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('selectMultipleHint')}</p>
                <input type="file" accept="image/*" multiple onChange={handleImageChange} className="hidden" />
              </label>
            </>
          )}

          {error && <p className="text-sm" style={{ color: 'var(--error)' }}>{error}</p>}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-5 border-t" style={{ borderColor: 'var(--border)' }}>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium border"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
          >
            {t('cancel')}
          </button>
          <button
            onClick={handleImport}
            disabled={loading || !canSubmit}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {loading ? <Loader size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {loading
              ? t('interpreting')
              : mode === 'image' && images.length > 1
                ? importNPages(images.length)
                : t('importRecipe')}
          </button>
        </div>
      </div>
    </div>
  )
}
