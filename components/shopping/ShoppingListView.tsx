'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Trash2, ShoppingCart, ChevronDown, ChevronRight, Check, Download, FileText, Copy } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import { translations } from '@/lib/i18n'
import { splitIngredient, parseQuantityToken } from '@/lib/utils'
import {
  CATEGORY_ORDER,
  CATEGORY_LABELS,
  clusterKey,
  categorize,
  type ShoppingCategory,
} from '@/lib/shoppingCategories'

interface Item {
  id: string
  batchId: string
  recipeId: string | null
  recipeTitle: string
  rawInput: string
  foodName: string | null
  category: string | null
  quantity: number | null
  unit: string | null
  checked: boolean
  createdAt: string
}

interface Batch {
  batchId: string
  recipeId: string | null
  recipeTitle: string
  createdAt: string
  count: number
}

type GroupBy = 'ingredient' | 'recipe'

export default function ShoppingListView({
  initialItems,
  initialGroupBy,
}: {
  initialItems: Item[]
  initialGroupBy: GroupBy
}) {
  const { t, lang } = useLanguage()
  const nItems = translations[lang].nItems as (n: number) => string
  const [items, setItems] = useState<Item[]>(initialItems)
  const [groupBy, setGroupBy] = useState<GroupBy>(initialGroupBy)
  const [confirmingClear, setConfirmingClear] = useState(false)
  // Pantry-staples section starts collapsed — these are items the user
  // probably already has, so they only need to verify on demand.
  const [pantryExpanded, setPantryExpanded] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportCopied, setExportCopied] = useState(false)

  const batches: Batch[] = useMemo(() => {
    const map = new Map<string, Batch>()
    for (const it of items) {
      const b = map.get(it.batchId)
      if (b) {
        b.count += 1
        if (it.createdAt < b.createdAt) b.createdAt = it.createdAt
      } else {
        map.set(it.batchId, {
          batchId: it.batchId,
          recipeId: it.recipeId,
          recipeTitle: it.recipeTitle,
          createdAt: it.createdAt,
          count: 1,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [items])

  // For 'recipe' mode: group items by batch, then within each batch cluster
  // by ingredient name so duplicates from different recipe sections (e.g. "50 g
  // Zucker für Teig" + "80 g Zucker für Guss") sum into a single shopping row.
  type RecipeCluster = {
    key: string
    displayName: string
    members: Item[]
  }
  const recipeGroups = useMemo(() => {
    return batches.map((b) => {
      const batchItems = items.filter((it) => it.batchId === b.batchId)
      const clusters = new Map<string, RecipeCluster>()
      for (const it of batchItems) {
        const baseName = (it.foodName ?? splitIngredient(it.rawInput).name ?? it.rawInput).trim()
        const key = clusterKey(baseName) || baseName.toLowerCase()
        const existing = clusters.get(key)
        if (existing) {
          existing.members.push(it)
          if (baseName.length > existing.displayName.length) existing.displayName = baseName
        } else {
          clusters.set(key, { key, displayName: baseName, members: [it] })
        }
      }
      // Preserve original sortOrder by using the smallest sortOrder of each cluster's members.
      const arr = Array.from(clusters.values())
      arr.sort((a, b) => {
        const ao = Math.min(...a.members.map((m) => batchItems.indexOf(m)))
        const bo = Math.min(...b.members.map((m) => batchItems.indexOf(m)))
        return ao - bo
      })
      return { batch: b, clusters: arr }
    })
  }, [batches, items])

  // For 'ingredient' mode: cluster items by normalized food name within each
  // category. Sum quantities when units match; otherwise show them separately.
  const ingredientGroups = useMemo(() => {
    type Cluster = {
      key: string
      displayName: string
      category: ShoppingCategory
      members: Item[]
    }
    const clusters = new Map<string, Cluster>()
    for (const it of items) {
      const baseName = (it.foodName ?? splitIngredient(it.rawInput).name ?? it.rawInput).trim()
      const key = clusterKey(baseName) || baseName.toLowerCase()
      const cat = ((it.category as ShoppingCategory) ?? categorize(`${baseName} ${it.rawInput}`)) as ShoppingCategory
      const groupKey = `${cat}::${key}`
      const existing = clusters.get(groupKey)
      if (existing) {
        existing.members.push(it)
        // Prefer the longest display name in the cluster (usually the most specific).
        if (baseName.length > existing.displayName.length) existing.displayName = baseName
      } else {
        clusters.set(groupKey, { key, displayName: baseName, category: cat, members: [it] })
      }
    }

    // Bucket clusters by category, preserving CATEGORY_ORDER.
    const byCategory = new Map<ShoppingCategory, Cluster[]>()
    for (const cat of CATEGORY_ORDER) byCategory.set(cat, [])
    for (const c of clusters.values()) {
      byCategory.get(c.category)!.push(c)
    }
    // Within each category, sort clusters alphabetically by display name.
    for (const list of byCategory.values()) {
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }))
    }
    return CATEGORY_ORDER
      .map((cat) => ({ category: cat, clusters: byCategory.get(cat)! }))
      .filter((g) => g.clusters.length > 0)
  }, [items])

  async function toggleChecked(id: string, checked: boolean) {
    setItems((prev) => prev.map((it) => it.id === id ? { ...it, checked } : it))
    await fetch(`/api/shopping-list/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checked }),
    })
  }

  async function setClusterChecked(memberIds: string[], checked: boolean) {
    setItems((prev) => prev.map((it) => memberIds.includes(it.id) ? { ...it, checked } : it))
    await Promise.all(memberIds.map((id) =>
      fetch(`/api/shopping-list/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checked }),
      })
    ))
  }

  async function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id))
    await fetch(`/api/shopping-list/${id}`, { method: 'DELETE' })
  }

  async function removeMany(ids: string[]) {
    if (ids.length === 0) return
    const idSet = new Set(ids)
    setItems((prev) => prev.filter((it) => !idSet.has(it.id)))
    await Promise.all(ids.map((id) => fetch(`/api/shopping-list/${id}`, { method: 'DELETE' })))
  }

  async function removeChecked() {
    await removeMany(items.filter((it) => it.checked).map((it) => it.id))
  }

  async function removeBatch(batchId: string) {
    setItems((prev) => prev.filter((it) => it.batchId !== batchId))
    await fetch(`/api/shopping-list/batch/${batchId}`, { method: 'DELETE' })
  }

  async function clearAll() {
    setItems([])
    setConfirmingClear(false)
    await fetch('/api/shopping-list', { method: 'DELETE' })
  }

  async function changeGroupBy(value: GroupBy) {
    setGroupBy(value)
    await fetch('/api/user', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shoppingGroupBy: value }),
    })
  }

  // Build a text version of the current list, mirroring the active grouping mode.
  // Used for both clipboard-copy and .txt download.
  function buildExportText(): string {
    const lines: string[] = ['# ' + t('shoppingList'), '']
    if (groupBy === 'ingredient') {
      for (const { category, clusters } of ingredientGroups) {
        lines.push('## ' + CATEGORY_LABELS[category][lang])
        for (const c of clusters) {
          const byUnit = new Map<string, number>()
          const unitless: string[] = []
          for (const m of c.members) {
            let value: number | null = null
            let unit: string | null = null
            if (m.quantity != null && m.unit) { value = m.quantity; unit = m.unit }
            else {
              const parsed = parseQuantityToken(splitIngredient(m.rawInput).quantity)
              if (parsed) { value = parsed.value; unit = parsed.unit }
            }
            if (value != null && unit) {
              const k = unit.toLowerCase()
              byUnit.set(k, (byUnit.get(k) ?? 0) + value)
            } else {
              const { quantity } = splitIngredient(m.rawInput)
              if (quantity) unitless.push(quantity)
            }
          }
          const summed = Array.from(byUnit.entries()).map(([u, q]) => `${formatNumber(q)} ${u}`)
          const qty = [...summed, ...unitless].join(' · ')
          lines.push(`- ${qty ? qty + ' ' : ''}${c.displayName}`)
        }
        lines.push('')
      }
    } else {
      for (const { batch, clusters } of recipeGroups) {
        lines.push('## ' + batch.recipeTitle)
        for (const c of clusters) {
          const byUnit = new Map<string, number>()
          const unitless: string[] = []
          for (const m of c.members) {
            let value: number | null = null
            let unit: string | null = null
            if (m.quantity != null && m.unit) { value = m.quantity; unit = m.unit }
            else {
              const parsed = parseQuantityToken(splitIngredient(m.rawInput).quantity)
              if (parsed) { value = parsed.value; unit = parsed.unit }
            }
            if (value != null && unit) {
              const k = unit.toLowerCase()
              byUnit.set(k, (byUnit.get(k) ?? 0) + value)
            } else {
              const { quantity } = splitIngredient(m.rawInput)
              if (quantity) unitless.push(quantity)
            }
          }
          const summed = Array.from(byUnit.entries()).map(([u, q]) => `${formatNumber(q)} ${u}`)
          const qty = [...summed, ...unitless].join(' · ')
          lines.push(`- ${qty ? qty + ' ' : ''}${c.displayName}`)
        }
        lines.push('')
      }
    }
    return lines.join('\n').trim() + '\n'
  }

  async function exportCopy() {
    const text = buildExportText()
    await navigator.clipboard.writeText(text)
    setExportCopied(true)
    setTimeout(() => { setExportCopied(false); setExportOpen(false) }, 1200)
  }

  function exportDownload() {
    const text = buildExportText()
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const date = new Date().toISOString().slice(0, 10)
    a.download = `einkaufsliste-${date}.txt`
    a.click()
    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <h1 className="font-display text-3xl font-semibold tracking-tight mb-6" style={{ color: 'var(--text-primary)' }}>
          {t('shoppingList')}
        </h1>
        <div className="card-organic border p-10 text-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <ShoppingCart size={32} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
          <p className="font-display text-lg font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            {t('shoppingListEmpty')}
          </p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{t('shoppingListEmptyHint')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {t('shoppingList')}
        </h1>
        <div className="flex items-center gap-2">
          {/* Group-by toggle */}
          <div className="flex rounded-lg border overflow-hidden text-xs" style={{ borderColor: 'var(--border-strong)' }}>
            {(['ingredient', 'recipe'] as const).map((v) => (
              <button
                key={v}
                onClick={() => changeGroupBy(v)}
                className="px-3 py-1.5 font-medium transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: groupBy === v ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: groupBy === v ? 'white' : 'var(--text-secondary)',
                }}
              >
                {v === 'ingredient' ? t('groupByIngredient') : t('groupByRecipe')}
              </button>
            ))}
          </div>

          {!confirmingClear ? (
            <>
              {/* Export menu */}
              <div className="relative">
                <button
                  onClick={() => setExportOpen((o) => !o)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                  aria-label={t('exportList')}
                >
                  <Download size={14} /> {t('exportList')}
                </button>
                {exportOpen && (
                  <div
                    className="absolute right-0 top-10 w-56 rounded-xl border shadow-lg py-1 z-50 text-sm"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
                  >
                    <button
                      onClick={exportCopy}
                      className="w-full flex items-center gap-2 px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {exportCopied ? <Check size={14} style={{ color: 'var(--accent)' }} /> : <Copy size={14} />}
                      <span>{exportCopied ? t('exportListCopied') : t('exportCopyText')}</span>
                    </button>
                    <button
                      onClick={exportDownload}
                      className="w-full flex items-center gap-2 px-3 py-2 transition-colors hover:bg-[var(--bg-surface)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <FileText size={14} />
                      <span>{t('exportDownloadText')}</span>
                    </button>
                  </div>
                )}
              </div>
              {items.some((it) => it.checked) && (
                <button
                  onClick={removeChecked}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  <Trash2 size={14} /> {t('deleteChecked')}
                </button>
              )}
              <button
                onClick={() => setConfirmingClear(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--error, #ef4444)' }}
              >
                <Trash2 size={14} /> {t('clearShoppingList')}
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('clearShoppingListConfirm')}</span>
              <button
                onClick={clearAll}
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-white"
                style={{ backgroundColor: 'var(--error, #ef4444)' }}
              >
                {t('delete')}
              </button>
              <button
                onClick={() => setConfirmingClear(false)}
                className="px-3 py-1.5 rounded-lg border text-sm font-medium"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
              >
                {t('cancel')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Added recipes summary — shown in both modes so user can verify */}
      <section className="card-organic border p-4 mb-6" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
        <h2 className="font-display text-sm font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
          {t('addedRecipes')}
        </h2>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>{t('addedRecipesHint')}</p>
        <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {batches.map((b) => (
            <li key={b.batchId} className="flex items-center gap-2 py-2">
              <div className="flex-1 min-w-0">
                {b.recipeId ? (
                  <Link href={`/recipes/${b.recipeId}`} className="text-sm font-medium truncate block" style={{ color: 'var(--text-primary)' }}>
                    {b.recipeTitle}
                  </Link>
                ) : (
                  <span className="text-sm font-medium truncate block" style={{ color: 'var(--text-primary)' }}>
                    {b.recipeTitle}
                  </span>
                )}
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('addedAt')}: {new Date(b.createdAt).toLocaleDateString()} · {nItems(b.count)}
                </span>
              </div>
              <button
                onClick={() => removeBatch(b.batchId)}
                className="shrink-0 p-1.5 rounded-lg"
                style={{ color: 'var(--text-muted)' }}
                title={t('removeBatch')}
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {groupBy === 'ingredient' ? (
        <div className="space-y-5">
          {ingredientGroups.map(({ category, clusters }) => {
            const isPantry = category === 'pantry_staples'
            const collapsed = isPantry && !pantryExpanded
            return (
            <section key={category}>
              {isPantry ? (
                <button
                  onClick={() => setPantryExpanded((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 mb-2 text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                    {pantryExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    {CATEGORY_LABELS[category][lang]}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {nItems(clusters.length)}
                  </span>
                </button>
              ) : (
                <h3 className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                  {CATEGORY_LABELS[category][lang]}
                </h3>
              )}
              {collapsed ? null : (
              <ul className="card-organic border divide-y overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
                {clusters.map((cluster) => {
                  const allChecked = cluster.members.every((m) => m.checked)
                  const memberIds = cluster.members.map((m) => m.id)
                  // Sum quantities across the cluster. Prefer stored quantity+unit;
                  // fall back to parsing the leading number+unit from rawInput so
                  // older items added before quantity was parsed server-side still
                  // aggregate correctly.
                  const byUnit = new Map<string, number>()
                  const unitless: string[] = []
                  for (const m of cluster.members) {
                    let value: number | null = null
                    let unit: string | null = null
                    if (m.quantity != null && m.unit) {
                      value = m.quantity
                      unit = m.unit
                    } else {
                      const parsed = parseQuantityToken(splitIngredient(m.rawInput).quantity)
                      if (parsed) { value = parsed.value; unit = parsed.unit }
                    }
                    if (value != null && unit) {
                      const key = unit.toLowerCase()
                      byUnit.set(key, (byUnit.get(key) ?? 0) + value)
                    } else {
                      const { quantity } = splitIngredient(m.rawInput)
                      if (quantity) unitless.push(quantity)
                    }
                  }
                  const summed = Array.from(byUnit.entries())
                    .map(([unit, qty]) => `${formatNumber(qty)} ${unit}`)
                  const qtyDisplay = [...summed, ...unitless].join(' · ')

                  return (
                    <li key={cluster.key + cluster.displayName} className="group flex items-center gap-3 px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={(e) => setClusterChecked(memberIds, e.target.checked)}
                        className="w-4 h-4 shrink-0 cursor-pointer"
                      />
                      {qtyDisplay ? (
                        <span
                          className="shrink-0 text-center text-xs font-semibold px-2 py-1 rounded-lg"
                          style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
                        >
                          {qtyDisplay}
                        </span>
                      ) : (
                        <span className="shrink-0" />
                      )}
                      <span
                        className="flex-1 text-sm capitalize"
                        style={{
                          color: allChecked ? 'var(--text-muted)' : 'var(--text-primary)',
                          textDecoration: allChecked ? 'line-through' : 'none',
                        }}
                      >
                        {cluster.displayName}
                      </span>
                      {isPantry ? (
                        <button
                          onClick={() => removeMany(memberIds)}
                          className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)' }}
                          title={t('haveItTooltip')}
                        >
                          <Check size={12} /> {t('haveIt')}
                        </button>
                      ) : (
                        <button
                          onClick={() => removeMany(memberIds)}
                          className="shrink-0 p-1.5 rounded-lg [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                          style={{ color: 'var(--text-muted)' }}
                          aria-label={t('delete')}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
              )}
            </section>
            )
          })}
        </div>
      ) : (
        <div className="space-y-5">
          {recipeGroups.map(({ batch, clusters }) => (
            <section key={batch.batchId}>
              <h3 className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-muted)' }}>
                {batch.recipeTitle}
              </h3>
              <ul className="card-organic border divide-y overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
                {clusters.map((cluster) => {
                  const allChecked = cluster.members.every((m) => m.checked)
                  const memberIds = cluster.members.map((m) => m.id)
                  // Sum across the cluster's members the same way as ingredient-mode.
                  const byUnit = new Map<string, number>()
                  const unitless: string[] = []
                  for (const m of cluster.members) {
                    let value: number | null = null
                    let unit: string | null = null
                    if (m.quantity != null && m.unit) {
                      value = m.quantity
                      unit = m.unit
                    } else {
                      const parsed = parseQuantityToken(splitIngredient(m.rawInput).quantity)
                      if (parsed) { value = parsed.value; unit = parsed.unit }
                    }
                    if (value != null && unit) {
                      const key = unit.toLowerCase()
                      byUnit.set(key, (byUnit.get(key) ?? 0) + value)
                    } else {
                      const { quantity } = splitIngredient(m.rawInput)
                      if (quantity) unitless.push(quantity)
                    }
                  }
                  const summed = Array.from(byUnit.entries()).map(([unit, qty]) => `${formatNumber(qty)} ${unit}`)
                  const qtyDisplay = [...summed, ...unitless].join(' · ')

                  return (
                    <li key={cluster.key + cluster.displayName} className="group flex items-center gap-3 px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={(e) => setClusterChecked(memberIds, e.target.checked)}
                        className="w-4 h-4 shrink-0 cursor-pointer"
                      />
                      {qtyDisplay ? (
                        <span
                          className="shrink-0 text-center text-xs font-semibold px-2 py-1 rounded-lg"
                          style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
                        >
                          {qtyDisplay}
                        </span>
                      ) : (
                        <span className="shrink-0" />
                      )}
                      <span
                        className="flex-1 text-sm capitalize"
                        style={{
                          color: allChecked ? 'var(--text-muted)' : 'var(--text-primary)',
                          textDecoration: allChecked ? 'line-through' : 'none',
                        }}
                      >
                        {cluster.displayName}
                      </span>
                      <button
                        onClick={() => removeMany(memberIds)}
                        className="shrink-0 p-1.5 rounded-lg [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={t('delete')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function formatNumber(n: number): string {
  // Drop trailing .0 so "500.0 g" → "500 g", but keep "1.5".
  return Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString()
}
