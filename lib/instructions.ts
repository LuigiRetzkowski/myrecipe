// Turns the stored instructions text (markdown-ish, usually a numbered list
// from the AI import) into structured steps and notes for display.

export interface ParsedStep {
  title: string | null   // "Hack würzen" from "**Hack würzen:** …"
  text: string           // the rest, may still contain **bold**
  duration: string | null // "15 Minuten" from a trailing "(ca. 15 Minuten)"
}

export interface ParsedInstructions {
  steps: ParsedStep[]
  notes: string[]          // paragraphs that are not numbered steps
}

const STEP_START = /^\s*(\d+)[.)]\s+(.*)$/
const BULLET = /^\s*[-*•]\s+(.*)$/
const TITLE = /^\*\*(.+?):?\*\*:?\s*(.*)$/
const DURATION = /\s*\((?:ca\.?\s*|etwa\s*|about\s*|approx\.?\s*)?([^()]*?\d[^()]*?(?:sek|sec|min|std|stunde|hour|h\b)[^()]*)\)\s*\.?$/i

function parseStep(raw: string): ParsedStep {
  let text = raw.trim()
  let duration: string | null = null
  const d = text.match(DURATION)
  if (d) {
    duration = d[1].trim()
    text = text.slice(0, d.index).trim()
  }
  let title: string | null = null
  const t = text.match(TITLE)
  if (t) {
    title = t[1].trim()
    text = t[2].trim()
  }
  return { title, text, duration }
}

export function parseInstructions(source: string | null | undefined): ParsedInstructions {
  const steps: string[] = []
  const notes: string[] = []
  let current: 'step' | 'note' | null = null

  for (const line of (source ?? '').split(/\r?\n/)) {
    if (!line.trim()) { current = null; continue }
    const step = line.match(STEP_START)
    if (step) { steps.push(step[2]); current = 'step'; continue }
    const bullet = line.match(BULLET)
    // Bullets with no numbered steps at all are treated as steps
    if (bullet && steps.length === 0 && notes.length === 0) { steps.push(bullet[1]); current = 'step'; continue }
    if (current === 'step' && steps.length) { steps[steps.length - 1] += ' ' + line.trim(); continue }
    if (current === 'note' && notes.length) { notes[notes.length - 1] += ' ' + line.trim(); continue }
    notes.push(line.trim())
    current = 'note'
  }

  // No numbered list at all: treat each paragraph as a step
  if (steps.length === 0 && notes.length > 0) {
    return { steps: notes.map(parseStep), notes: [] }
  }
  return { steps: steps.map(parseStep), notes }
}

export type InlinePart = { kind: 'text' | 'bold' | 'amount'; value: string }

const AMOUNT = /(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:g|kg|ml|l|EL|TL|Prisen?|Stück|Zehen?|Dosen?|Bund|Tassen?|cups?|tbsp|tsp|oz|°C|°)(?![a-zA-ZäöüÄÖÜß]))/g

// Splits a line into plain text, **bold** parts and highlighted amounts.
export function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = []
  const boldSplit = text.split(/\*\*(.+?)\*\*/g)
  boldSplit.forEach((chunk, i) => {
    if (!chunk) return
    if (i % 2 === 1) { parts.push({ kind: 'bold', value: chunk }); return }
    let last = 0
    for (const m of chunk.matchAll(AMOUNT)) {
      if (m.index! > last) parts.push({ kind: 'text', value: chunk.slice(last, m.index) })
      parts.push({ kind: 'amount', value: m[0] })
      last = m.index! + m[0].length
    }
    if (last < chunk.length) parts.push({ kind: 'text', value: chunk.slice(last) })
  })
  return parts
}
