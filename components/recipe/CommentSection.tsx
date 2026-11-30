'use client'

import { useState } from 'react'
import { Pencil, Trash2, Check, X } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'

interface Comment {
  id: string
  body: string
  createdAt: string
  updatedAt: string
  userId: string
  user: { id: string; displayName: string | null; email: string }
}

export default function CommentSection({
  recipeId,
  initialComments,
  currentUserId,
}: {
  recipeId: string
  initialComments: Comment[]
  currentUserId: string
}) {
  const { t } = useLanguage()
  const [comments, setComments] = useState<Comment[]>(initialComments)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')

  async function addComment(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || posting) return
    setPosting(true)
    try {
      const res = await fetch(`/api/recipes/${recipeId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      if (res.ok) {
        const c = await res.json()
        setComments((prev) => [...prev, c])
        setDraft('')
      }
    } finally {
      setPosting(false)
    }
  }

  async function commitEdit(id: string) {
    const body = editBody.trim()
    if (!body) return
    const res = await fetch(`/api/comments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    })
    if (res.ok) {
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, body, updatedAt: new Date().toISOString() } : c))
      setEditingId(null)
    }
  }

  async function removeComment(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id))
    await fetch(`/api/comments/${id}`, { method: 'DELETE' })
  }

  return (
    <section className="mb-8 print:hidden">
      <h2 className="font-display text-2xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
        {t('comments')}
      </h2>

      {comments.length === 0 ? (
        <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>{t('noCommentsYet')}</p>
      ) : (
        <ul className="space-y-4 mb-5">
          {comments.map((c) => {
            const author = c.user.displayName ?? c.user.email.split('@')[0]
            const isMine = c.userId === currentUserId
            const edited = c.updatedAt !== c.createdAt
            const isEditing = editingId === c.id
            return (
              <li
                key={c.id}
                className="card-organic border p-4"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{author}</span>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                      {edited && ` · ${t('edited')}`}
                    </span>
                  </div>
                  {isMine && !isEditing && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => { setEditingId(c.id); setEditBody(c.body) }}
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={t('edit')}
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={() => removeComment(c.id)}
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={t('delete')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 rounded-lg border text-sm outline-none resize-y"
                      style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-base)', color: 'var(--text-primary)' }}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => commitEdit(c.id)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Check size={12} /> {t('save')}
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                      >
                        <X size={12} /> {t('cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>{c.body}</p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <form onSubmit={addComment} className="flex flex-col gap-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={t('commentPlaceholder')}
          className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none resize-y"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={posting || !draft.trim()}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {posting ? t('addingComment') : t('postComment')}
          </button>
        </div>
      </form>
    </section>
  )
}
