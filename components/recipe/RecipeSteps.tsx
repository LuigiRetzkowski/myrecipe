'use client'

import { useState } from 'react'
import { Check, Clock, Lightbulb } from 'lucide-react'
import { parseInstructions, inlineParts } from '@/lib/instructions'

function Inline({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((p, i) =>
        p.kind === 'text' ? (
          <span key={i}>{p.value}</span>
        ) : (
          <strong key={i} className="font-semibold" style={{ color: 'var(--text-primary)' }}>{p.value}</strong>
        )
      )}
    </>
  )
}

// Shows the instructions as numbered step cards: a title, the text with
// amounts in bold, a time chip, and a tap-to-check-off state for cooking.
export default function RecipeSteps({ instructions }: { instructions: string }) {
  const { steps, notes } = parseInstructions(instructions)
  const [done, setDone] = useState<Set<number>>(new Set())

  function toggle(i: number) {
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  return (
    <div className="space-y-3">
      <ol className="space-y-3">
        {steps.map((step, i) => {
          const isDone = done.has(i)
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => toggle(i)}
                aria-pressed={isDone}
                className="w-full text-left flex gap-4 p-4 rounded-2xl border transition-opacity"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  opacity: isDone ? 0.55 : 1,
                }}
              >
                <span
                  className="shrink-0 flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold"
                  style={isDone
                    ? { backgroundColor: 'var(--accent)', color: 'white' }
                    : { backgroundColor: 'var(--accent-subtle)', color: 'var(--accent)' }}
                >
                  {isDone ? <Check size={16} /> : i + 1}
                </span>
                <span className="flex-1 min-w-0">
                  {(step.title || step.duration) && (
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1">
                      {step.title && (
                        <span
                          className="font-display text-base font-semibold"
                          style={{ color: 'var(--text-primary)', textDecoration: isDone ? 'line-through' : undefined }}
                        >
                          {step.title}
                        </span>
                      )}
                      {step.duration && (
                        <span
                          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                        >
                          <Clock size={11} /> {step.duration}
                        </span>
                      )}
                    </span>
                  )}
                  <span className="block text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <Inline text={step.text} />
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {notes.map((note, i) => (
        <div
          key={i}
          className="flex gap-3 p-4 rounded-2xl text-sm leading-relaxed"
          style={{ backgroundColor: 'var(--accent-subtle)', color: 'var(--text-primary)' }}
        >
          <Lightbulb size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
          <p><Inline text={note.replace(/^\*\*(Hinweis|Tipp|Note|Tip|Notes?)\s*:?\s*\*\*\s*:?\s*/i, '')} /></p>
        </div>
      ))}
    </div>
  )
}
