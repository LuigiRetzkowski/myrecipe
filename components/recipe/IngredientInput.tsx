'use client'

import { useState, useEffect, useRef } from 'react'
import { Trash2, AlertCircle, Pencil, Check, Plus, Loader, Calculator } from 'lucide-react'
import { splitIngredient, isSpice, pluralizeUnit, hasLeadingQuantity } from '@/lib/utils'
import { useLanguage } from '@/context/LanguageContext'

interface IngredientRow {
  id: string          // local UUID for React key
  dbId?: string       // DB id — present for existing ingredients, absent for new ones
  rawInput: string
  // Structured display data — populated from AI import or Edamam
  quantityLabel?: string  // e.g. "200 g" or "2 tbsp"
  nameLabel?: string      // clean food name
  unit?: string | null    // stored unit from DB, preserved on save
  calories?: number
  protein?: number
  carbs?: number
  fat?: number
  status: 'loading' | 'success' | 'error' | 'editing'
}

interface InitialIngredient {
  dbId?: string         // DB id for update-in-place on save
  rawInput: string
  foodName?: string | null
  quantity?: number | null
  unit?: string | null
  caloriesPerServing?: number | null
  proteinG?: number | null
  carbsG?: number | null
  fatG?: number | null
}

interface IngredientInputProps {
  servings: number
  onChange: (ingredients: IngredientRow[]) => void
  initialIngredients?: InitialIngredient[]
}

function applyPlural(label: string): string {
  const match = label.match(/^([\d\s\/\.,½¼¾⅓⅔⅛]+)\s*([a-zA-ZäöüÄÖÜß]+)(.*)/  )
  if (!match) return label
  const num = parseFloat(match[1].trim().replace(',', '.'))
  return `${match[1].trim()} ${pluralizeUnit(match[2], num)}${match[3]}`
}

function buildQuantityLabel(quantity?: number | null, unit?: string | null): string {
  if (!quantity && !unit) return ''
  const parts: string[] = []
  if (quantity != null) parts.push(String(quantity))
  if (unit) parts.push(unit)
  return parts.join(' ')
}

// A row only gets a nutrition lookup when it names a real amount. Spices are
// skipped (negligible kcal), and so are lines without any quantity — the
// estimator would otherwise silently assume ~100 g and report kcal for an
// amount the user never entered.
function needsNutrition(rawInput: string, name?: string | null, quantityGiven = hasLeadingQuantity(rawInput)): boolean {
  return quantityGiven && !isSpice(rawInput, name)
}

export default function IngredientInput({ servings, onChange, initialIngredients }: IngredientInputProps) {
  const { t } = useLanguage()
  const [rows, setRows] = useState<IngredientRow[]>(() => {
    if (initialIngredients?.length) {
      return initialIngredients.map((ing) => {
        const { quantity: parsedQty, name: parsedName } = splitIngredient(ing.rawInput, ing.foodName)
        // If DB unit is missing, try to recover it from the parsed quantity string
        const recoveredUnit = ing.unit ?? (parsedQty?.match(/[a-zA-ZäöüÄÖÜß]+/)?.[0] ?? null)
        const quantityLabel = buildQuantityLabel(ing.quantity, recoveredUnit)
        const quantityGiven = ing.quantity != null || hasLeadingQuantity(ing.rawInput)
        const needs = needsNutrition(ing.rawInput, ing.foodName, quantityGiven)
        // Stored kcal on a row without an amount came from an earlier guess — drop
        // them so the form shows what the server will keep on save.
        const hasCalories = needs && ing.caloriesPerServing != null
        // Prefer parsedQty (has number+unit from rawInput) unless only bare unit from buildQuantityLabel
        const parsedIsOnlyNumber = !parsedQty || /^[\d\s\/\.,½¼¾⅓⅔⅛]+$/.test(parsedQty.trim())
        return {
          id: crypto.randomUUID(),
          dbId: ing.dbId,
          rawInput: ing.rawInput,
          quantityLabel: (!parsedIsOnlyNumber ? parsedQty : (quantityLabel || parsedQty)) || undefined,
          nameLabel: ing.foodName ?? parsedName,
          unit: recoveredUnit,
          // DB stores per-serving; convert back to total so the form always works with totals
          calories: hasCalories && ing.caloriesPerServing != null ? ing.caloriesPerServing * servings : undefined,
          protein: hasCalories && ing.proteinG != null ? ing.proteinG * servings : undefined,
          carbs: hasCalories && ing.carbsG != null ? ing.carbsG * servings : undefined,
          fat: hasCalories && ing.fatG != null ? ing.fatG * servings : undefined,
          // Nutrition is only fetched when the user presses "Calculate nutrition",
          // so a row without kcal simply shows no badge until then.
          status: 'success',
        }
      })
    }
    return []
  })
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const [calculating, setCalculating] = useState(false)
  const [calcError, setCalcError] = useState<string | null>(null)

  useEffect(() => {
    onChange(rows)
  }, [rows, onChange])

  // Rows that name a real amount (spices and amount-less lines are skipped).
  const nutritionRows = rows.filter((r) => r.status !== 'editing' && needsNutrition(r.rawInput, r.nameLabel))
  const missingRows = nutritionRows.filter((r) => r.calories == null)

  // One request for the whole list (cheap model, see /api/nutrition/batch).
  // Calculates the rows that have no values yet; if all have values, it
  // recalculates everything.
  async function calculateNutrition() {
    const targets = missingRows.length > 0 ? missingRows : nutritionRows
    if (targets.length === 0) return
    const ids = new Set(targets.map((r) => r.id))
    const queries = targets.map((r) => r.nameLabel ? `${r.quantityLabel ?? ''} ${r.nameLabel}`.trim() : r.rawInput)

    setCalculating(true)
    setCalcError(null)
    setRows((prev) => prev.map((r) => ids.has(r.id) ? { ...r, status: 'loading' } : r))
    try {
      const res = await fetch('/api/nutrition/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ingredients: queries }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? t('nutritionCalcFailed'))
      const byId = new Map<string, { foodName: string; caloriesTotal: number; proteinG: number; carbsG: number; fatG: number }>()
      for (const r of data.results ?? []) {
        const target = targets[r.index]
        if (target) byId.set(target.id, r)
      }
      setRows((prev) => prev.map((r) => {
        if (!ids.has(r.id)) return r
        const n = byId.get(r.id)
        if (!n) return { ...r, status: 'error', calories: undefined, protein: undefined, carbs: undefined, fat: undefined }
        return {
          ...r,
          status: 'success',
          nameLabel: r.nameLabel ?? n.foodName,
          quantityLabel: r.quantityLabel ?? (splitIngredient(r.rawInput, n.foodName).quantity || undefined),
          calories: n.caloriesTotal,
          protein: n.proteinG,
          carbs: n.carbsG,
          fat: n.fatG,
        }
      }))
    } catch (e) {
      setCalcError(e instanceof Error ? e.message : t('nutritionCalcFailed'))
      setRows((prev) => prev.map((r) => ids.has(r.id) ? { ...r, status: r.calories != null ? 'success' : 'error' } : r))
    } finally {
      setCalculating(false)
    }
  }

  function addIngredient() {
    const trimmed = draft.trim()
    if (!trimmed) return
    const id = crypto.randomUUID()
    const { quantity, name } = splitIngredient(trimmed)
    setRows((prev) => [
      ...prev,
      { id, rawInput: trimmed, quantityLabel: quantity || undefined, nameLabel: name || undefined, status: 'success' },
    ])
    setDraft('')
    inputRef.current?.focus()
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id))
  }

  function startEdit(id: string) {
    setRows((prev) => prev.map((r) => r.id === id ? { ...r, status: 'editing' } : r))
  }

  function commitEdit(id: string, newValue: string) {
    const trimmed = newValue.trim()
    if (!trimmed) { removeRow(id); return }
    const { quantity, name } = splitIngredient(trimmed)
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, rawInput: trimmed, quantityLabel: quantity || undefined, nameLabel: name || undefined, status: 'success', calories: undefined, protein: undefined, carbs: undefined, fat: undefined }
          : r
      )
    )
  }

  return (
    <div>
      {/* ── Add input ── */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 transition-colors focus-within:border-[var(--accent)]"
        style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
      >
        <Plus size={15} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addIngredient() } }}
          placeholder={t('addIngredientPlaceholder')}
          className="flex-1 text-sm bg-transparent outline-none"
          style={{ color: 'var(--text-primary)' }}
        />
        {draft.trim() && (
          <button
            type="button"
            onClick={addIngredient}
            className="shrink-0 px-3 py-1 rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t('add')}
          </button>
        )}
      </div>

      {/* ── Ingredient list ── */}
      {rows.length > 0 && (
        <ul className="mt-3 rounded-xl overflow-hidden border divide-y" style={{ borderColor: 'var(--border)' }}>
          {rows
            .map((row, idx) => ({ row, idx, spice: isSpice(row.rawInput, row.nameLabel) }))
            .sort((a, b) => a.spice === b.spice ? a.idx - b.idx : (a.spice ? 1 : -1))
            .map(({ row }) => {
            if (row.status === 'editing') {
              return (
                <EditingRow
                  key={row.id}
                  row={row}
                  onCommit={(v) => commitEdit(row.id, v)}
                  onCancel={() =>
                    setRows((prev) =>
                      prev.map((r) => r.id === row.id ? { ...r, status: 'success' } : r)
                    )
                  }
                />
              )
            }

            if (row.status === 'loading') {
              return (
                <li key={row.id} className="flex items-center gap-3 px-4 py-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="shrink-0 w-20 h-5 rounded-lg animate-pulse" style={{ backgroundColor: 'var(--border)' }} />
                  <span className="flex-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                    {row.nameLabel ?? row.rawInput}
                  </span>
                  <Loader size={13} className="animate-spin shrink-0" style={{ color: 'var(--text-muted)' }} />
                </li>
              )
            }

            if (row.status === 'error') {
              const { quantity, name } = splitIngredient(row.rawInput, row.nameLabel)
              return (
                <li key={row.id} className="group flex items-center gap-3 px-4 py-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="shrink-0 w-20 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                    {row.quantityLabel ?? quantity ?? '—'}
                  </span>
                  <span className="flex-1 text-sm capitalize" style={{ color: 'var(--text-secondary)' }}>
                    {row.nameLabel ?? name ?? row.rawInput}
                  </span>
                  <span className="text-xs shrink-0 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <AlertCircle size={11} /> {t('noMacros')}
                  </span>
                  <div className="flex gap-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity ml-1">
                    <button type="button" onClick={() => startEdit(row.id)} className="p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }}><Pencil size={12} /></button>
                    <button type="button" onClick={() => removeRow(row.id)} className="p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }}><Trash2 size={12} /></button>
                  </div>
                </li>
              )
            }

            // success — 3 columns: quantity | name | kcal
            const { quantity, name } = splitIngredient(row.rawInput, row.nameLabel)
            const displayQty = applyPlural(row.quantityLabel ?? quantity ?? '')
            const displayName = row.nameLabel ?? name

            return (
              <li key={row.id} className="group flex items-center gap-3 px-4 py-3" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                {/* Col 1: quantity */}
                <span
                  className="shrink-0 w-20 text-center text-xs font-semibold px-2 py-1 rounded-lg"
                  style={displayQty
                    ? { backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }
                    : { color: 'transparent' }
                  }
                >
                  {displayQty || '·'}
                </span>

                {/* Col 2: name */}
                <span className="flex-1 text-sm capitalize font-medium" style={{ color: 'var(--text-primary)' }}>
                  {displayName}
                </span>

                {/* Col 3: kcal — omitted for spices and for rows without an amount */}
                {row.calories != null && (
                  <span
                    className="shrink-0 text-xs font-semibold px-2 py-1 rounded-lg"
                    style={{ backgroundColor: '#F9731618', color: 'var(--macro-calories)' }}
                  >
                    {Math.round(row.calories)} kcal
                  </span>
                )}

                {/* Hover actions */}
                <div className="flex gap-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button type="button" onClick={() => startEdit(row.id)} className="p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }}><Pencil size={12} /></button>
                  <button type="button" onClick={() => removeRow(row.id)} className="p-1.5 rounded-lg" style={{ color: 'var(--text-muted)' }}><Trash2 size={12} /></button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* ── Nutrition: only on request, one cheap API call for the whole list ── */}
      {nutritionRows.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={calculateNutrition}
            disabled={calculating}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors disabled:opacity-50"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)', backgroundColor: 'var(--accent-subtle)' }}
          >
            {calculating ? <Loader size={14} className="animate-spin" /> : <Calculator size={14} />}
            {calculating
              ? t('nutritionCalculating')
              : missingRows.length > 0 ? t('nutritionCalculate') : t('nutritionRecalculate')}
          </button>
          {calcError && <span className="text-xs" style={{ color: 'var(--error, #ef4444)' }}>{calcError}</span>}
        </div>
      )}
    </div>
  )
}

function EditingRow({ row, onCommit, onCancel }: { row: IngredientRow; onCommit: (val: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState(row.rawInput)
  const { t } = useLanguage()
  return (
    <li className="flex items-center gap-2 px-4 py-2.5" style={{ backgroundColor: 'var(--bg-elevated)', outline: '2px solid var(--accent)', outlineOffset: '-2px' }}>
      <input
        autoFocus
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); onCommit(value) }
          if (e.key === 'Escape') onCancel()
        }}
        className="flex-1 text-sm bg-transparent outline-none"
        style={{ color: 'var(--text-primary)' }}
      />
      <button type="button" onClick={() => onCommit(value)} className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white" style={{ backgroundColor: 'var(--accent)' }}>
        <Check size={11} /> {t('save')}
      </button>
      <button type="button" onClick={onCancel} className="shrink-0 text-xs px-2 py-1 rounded-lg" style={{ color: 'var(--text-muted)' }}>
        {t('cancel')}
      </button>
    </li>
  )
}

export type { IngredientRow }
