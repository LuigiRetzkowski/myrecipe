import { describe, it, expect } from 'vitest'
import { parseInstructions, inlineParts } from '@/lib/instructions'

const SAMPLE = `1. **Hack würzen:** 750 g Rinderhack mischen.
2. **Hack knusprig braten:** 3 EL Olivenöl erhitzen. (ca. 15 Minuten)
3. **Aromaten anbraten:** Anbraten, bis es duftet. (ca. 1 Minute 30 Sekunden)

**Hinweis:** Die Mengen sind Startwerte.`

describe('parseInstructions', () => {
  it('splits steps, titles, durations and notes', () => {
    const r = parseInstructions(SAMPLE)
    expect(r.steps).toHaveLength(3)
    expect(r.steps[0]).toEqual({ title: 'Hack würzen', text: '750 g Rinderhack mischen.', duration: null })
    expect(r.steps[1].duration).toBe('15 Minuten')
    expect(r.steps[1].text).toBe('3 EL Olivenöl erhitzen.')
    expect(r.steps[2].duration).toBe('1 Minute 30 Sekunden')
    expect(r.notes).toEqual(['**Hinweis:** Die Mengen sind Startwerte.'])
  })

  it('joins wrapped lines into the step', () => {
    const r = parseInstructions('1. Erste Zeile\nweiter geht es\n2. Zweiter')
    expect(r.steps.map((s) => s.text)).toEqual(['Erste Zeile weiter geht es', 'Zweiter'])
  })

  it('treats plain paragraphs as steps when there is no list', () => {
    const r = parseInstructions('Alles mischen.\n\nBacken.')
    expect(r.steps.map((s) => s.text)).toEqual(['Alles mischen.', 'Backen.'])
    expect(r.notes).toEqual([])
  })

  it('handles empty input', () => {
    expect(parseInstructions(null)).toEqual({ steps: [], notes: [] })
  })
})

describe('inlineParts', () => {
  it('marks bold text and amounts', () => {
    expect(inlineParts('Mit **Salz** und 750 g Hack, 3 EL Öl')).toEqual([
      { kind: 'text', value: 'Mit ' },
      { kind: 'bold', value: 'Salz' },
      { kind: 'text', value: ' und ' },
      { kind: 'amount', value: '750 g' },
      { kind: 'text', value: ' Hack, ' },
      { kind: 'amount', value: '3 EL' },
      { kind: 'text', value: ' Öl' },
    ])
  })
  it('does not mark plain numbers or words starting like units', () => {
    expect(inlineParts('3 rote Chilis, 2 Limetten')).toEqual([{ kind: 'text', value: '3 rote Chilis, 2 Limetten' }])
    expect(inlineParts('2 Lauchzwiebeln')).toEqual([{ kind: 'text', value: '2 Lauchzwiebeln' }])
  })
})
