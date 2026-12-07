'use client'

import { uploadRecipePhotos } from '@/lib/resizeImage'
import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import IngredientInput, { type IngredientRow } from '@/components/recipe/IngredientInput'
import MacroCard from '@/components/recipe/MacroCard'
import { PRESET_TAGS } from '@/types'
import type { Recipe, Ingredient, Tag } from '@prisma/client'
import { useLanguage } from '@/context/LanguageContext'

type RecipeWithDetails = Recipe & {
  ingredients: Ingredient[]
  recipeTags: Array<{ tag: Tag }>
  photos: Array<{ id: string; url: string; path: string; sortOrder: number }>
}

export default function EditRecipeForm({
  recipe,
  customTags = [],
  showCustomTags = true,
}: {
  recipe: RecipeWithDetails
  customTags?: string[]
  showCustomTags?: boolean
}) {
  const router = useRouter()
  const { t } = useLanguage()
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState(recipe.title)
  const [description, setDescription] = useState(recipe.description ?? '')
  const [servings, setServings] = useState(recipe.servings)
  const [prepTimeMins, setPrepTimeMins] = useState(recipe.prepTimeMins?.toString() ?? '')
  const [cookTimeMins, setCookTimeMins] = useState(recipe.cookTimeMins?.toString() ?? '')
  const [difficulty, setDifficulty] = useState(recipe.difficulty ?? '')
  const [sourceUrl, setSourceUrl] = useState(recipe.sourceUrl ?? '')
  const [sourceType, setSourceType] = useState(recipe.sourceType ?? '')
  const [instructions, setInstructions] = useState(recipe.instructions ?? '')
  const [isPublic, setIsPublic] = useState(recipe.isPublic)
  const [selectedTags, setSelectedTags] = useState<string[]>(
    recipe.recipeTags.map((rt) => rt.tag.name)
  )
  const [customTag, setCustomTag] = useState('')
  const [ingredients, setIngredients] = useState<IngredientRow[]>([])
  const [newPhotoFiles, setNewPhotoFiles] = useState<Array<{ file: File; preview: string }>>([])

  const handleIngredientsChange = useCallback((rows: IngredientRow[]) => {
    setIngredients(rows)
  }, [])

  function addPhotos(files: File[]) {
    const valid = files.filter((f) => f.type.startsWith('image/'))
    setNewPhotoFiles((prev) => [
      ...prev,
      ...valid.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ])
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag])
  }

  function addCustomTag() {
    const t = customTag.trim().toLowerCase()
    if (t && !selectedTags.includes(t)) setSelectedTags((prev) => [...prev, t])
    setCustomTag('')
  }

  const macroIngredients = ingredients.map((r) => ({
    caloriesPerServing: r.calories != null ? Math.round((r.calories / servings) * 10) / 10 : null,
    proteinG: r.protein != null ? Math.round((r.protein / servings) * 10) / 10 : null,
    carbsG: r.carbs != null ? Math.round((r.carbs / servings) * 10) / 10 : null,
    fatG: r.fat != null ? Math.round((r.fat / servings) * 10) / 10 : null,
  }))

  async function handleSubmit(e?: React.FormEvent | React.MouseEvent) {
    e?.preventDefault()
    if (!title.trim()) return
    setSaving(true)

    try {
      // 1. Update recipe metadata
      await fetch(`/api/recipes/${recipe.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description: description || null,
          servings,
          prepTimeMins: prepTimeMins ? parseInt(prepTimeMins) : null,
          cookTimeMins: cookTimeMins ? parseInt(cookTimeMins) : null,
          difficulty: difficulty || null,
          sourceUrl: sourceUrl || null,
          sourceType: sourceType || null,
          instructions: instructions || null,
          isPublic,
          tags: selectedTags,
        }),
      })

      // 2. Upload any new photos
      if (newPhotoFiles.length > 0) {
        const photoError = await uploadRecipePhotos(recipe.id, newPhotoFiles.map(({ file }) => file))
        if (photoError) console.error('Photo upload:', photoError)
      }

      // 3. Bulk replace ingredients
      const validIngredients = ingredients.filter((r) => r.rawInput.trim())
      if (validIngredients.length > 0) {
        await fetch(`/api/recipes/${recipe.id}/ingredients`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validIngredients.map((r, i) => ({
            dbId: r.dbId,
            rawInput: r.rawInput,
            sortOrder: i,
            unit: r.unit,
            // Send existing nutrition per-serving so the API never needs to re-fetch
            caloriesPerServing: r.calories != null ? Math.round((r.calories / servings) * 10) / 10 : null,
            proteinG: r.protein != null ? Math.round((r.protein / servings) * 10) / 10 : null,
            carbsG: r.carbs != null ? Math.round((r.carbs / servings) * 10) / 10 : null,
            fatG: r.fat != null ? Math.round((r.fat / servings) * 10) / 10 : null,
          }))),
        })
      }

      // Hard navigate to bypass Next.js router cache — ensures detail page re-renders from DB
      window.location.href = `/recipes/${recipe.id}`
    } catch {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('editRecipeTitle')}</h1>
        <button
          type="button"
          onClick={() => router.push(`/recipes/${recipe.id}`)}
          className="text-sm"
          style={{ color: 'var(--text-muted)' }}
        >
          {t('cancel')}
        </button>
      </div>

      <div onKeyDown={(e) => { if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement)) e.preventDefault() }} className="space-y-8">
        {/* Basics */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('basics')}</h2>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('title')} *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('description')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none resize-none"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
            />
          </div>

          {/* Existing photos */}
          {recipe.photos.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {t('existingPhotos')}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {recipe.photos.map((p, i) => (
                  <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                    <img src={p.url} alt="" className="w-full h-full object-cover" />
                    {i === 0 && (
                      <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded text-xs text-white" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>{t('cover')}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add new photos */}
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t('addMorePhotos')} {newPhotoFiles.length > 0 && <span style={{ color: 'var(--text-muted)' }}>({newPhotoFiles.length})</span>}
            </label>
            {newPhotoFiles.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-3">
                {newPhotoFiles.map((p, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                    <img src={p.preview} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setNewPhotoFiles((prev) => prev.filter((_, j) => j !== i))}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
                    >×</button>
                  </div>
                ))}
              </div>
            )}
            <label
              onDrop={(e) => { e.preventDefault(); addPhotos(Array.from(e.dataTransfer.files)) }}
              onDragOver={(e) => e.preventDefault()}
              className="flex flex-col items-center justify-center w-full py-5 rounded-xl border-2 border-dashed cursor-pointer"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
            >
              <span className="text-xl mb-1">📷</span>
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('clickOrDragPhotos')}</span>
              <input type="file" accept="image/*" multiple onChange={(e) => e.target.files && addPhotos(Array.from(e.target.files))} className="hidden" />
            </label>
          </div>
        </section>

        {/* Details */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('details')}</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('servings')}</label>
              <input
                type="number"
                value={servings}
                onChange={(e) => setServings(Math.max(1, parseInt(e.target.value) || 1))}
                min={1}
                className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('difficulty')}</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                <option value="">—</option>
                <option value="easy">{t('easy')}</option>
                <option value="medium">{t('medium')}</option>
                <option value="hard">{t('hard')}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('prepTimeMins')}</label>
              <input
                type="number"
                value={prepTimeMins}
                onChange={(e) => setPrepTimeMins(e.target.value)}
                min={0}
                placeholder="—"
                className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('cookTimeMins')}</label>
              <input
                type="number"
                value={cookTimeMins}
                onChange={(e) => setCookTimeMins(e.target.value)}
                min={0}
                placeholder="—"
                className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>{t('sourceUrl')}</label>
            <div className="flex gap-2">
              <input
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                type="url"
                placeholder="https://..."
                className="flex-1 px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="px-3 py-2.5 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                <option value="">{t('sourceType')}</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="website">Website</option>
                <option value="book">Book</option>
              </select>
            </div>
          </div>

          {/* Visibility */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t('visibility')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('visibilityDesc')}</p>
            </div>
            <div className="flex rounded-lg border overflow-hidden text-sm shrink-0" style={{ borderColor: 'var(--border-strong)' }}>
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => setIsPublic(v)}
                  className="px-4 py-1.5 font-medium transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: isPublic === v ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: isPublic === v ? 'white' : 'var(--text-secondary)',
                  }}
                >
                  {v ? t('public') : t('private')}
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>{t('tags')}</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {PRESET_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: selectedTags.includes(tag) ? 'var(--accent)' : 'var(--bg-surface)',
                    color: selectedTags.includes(tag) ? 'white' : 'var(--text-secondary)',
                    border: `1px solid ${selectedTags.includes(tag) ? 'var(--accent)' : 'var(--border)'}`,
                  }}
                >
                  {tag.toUpperCase()}
                </button>
              ))}
            </div>

            {showCustomTags && customTags.length > 0 && (
              <>
                <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>{t('customTagsLabel')}</p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {customTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: selectedTags.includes(tag) ? 'var(--accent)' : 'var(--bg-surface)',
                        color: selectedTags.includes(tag) ? 'white' : 'var(--text-secondary)',
                        border: `1px solid ${selectedTags.includes(tag) ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      {tag.toUpperCase()}
                    </button>
                  ))}
                </div>
              </>
            )}

            {selectedTags
              .filter((t) => !PRESET_TAGS.includes(t as typeof PRESET_TAGS[number]))
              .filter((t) => !(showCustomTags && customTags.includes(t)))
              .length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedTags
                  .filter((t) => !PRESET_TAGS.includes(t as typeof PRESET_TAGS[number]))
                  .filter((t) => !(showCustomTags && customTags.includes(t)))
                  .map((t) => (
                    <span key={t} className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: 'var(--accent)', color: 'white' }}>
                      {t.toUpperCase()}
                      <button type="button" onClick={() => setSelectedTags((prev) => prev.filter((x) => x !== t))} className="ml-0.5 opacity-70 hover:opacity-100">×</button>
                    </span>
                  ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomTag())}
                placeholder={t('customTagPlaceholder')}
                className="flex-1 px-3 py-2 rounded-lg border text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
              <button type="button" onClick={addCustomTag} className="px-3 py-2 rounded-lg text-sm font-medium border" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}>
                {t('add')}
              </button>
            </div>
          </div>
        </section>

        {/* Ingredients */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('ingredients')}</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t('macrosNote')}
          </p>
          <IngredientInput
            servings={servings}
            onChange={handleIngredientsChange}
            initialIngredients={recipe.ingredients.map((ing) => ({
              dbId: ing.id,
              rawInput: ing.rawInput,
              quantity: null,
              unit: ing.unit,
              // Pass DB per-serving values as-is — IngredientInput converts to total internally
              caloriesPerServing: ing.caloriesPerServing,
              proteinG: ing.proteinG,
              carbsG: ing.carbsG,
              fatG: ing.fatG,
            }))}
          />
          {macroIngredients.some((i) => i.caloriesPerServing != null) && (
            <MacroCard ingredients={macroIngredients} servings={servings} />
          )}
        </section>

        {/* Instructions */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('instructions')}</h2>
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={10}
            placeholder={t('instructionsPlaceholder')}
            className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none resize-none font-mono"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          />
        </section>

        {/* Submit */}
        <div className="sticky bottom-0 pb-4 pt-2" style={{ backgroundColor: 'var(--bg-base)' }}>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !title.trim()}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {saving ? t('saving') : t('saveChanges')}
          </button>
        </div>
      </div>
    </div>
  )
}
