'use client'

import { Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  addComment,
  editComment,
  removeComment,
  resolveComment,
  unresolveComment,
} from '@/actions/documents.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { CommentWithAuthor } from '@/dal/documents'

const INPUT =
  'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 resize-none'
const BRAND = `${PILL} ${PILL_BRAND} disabled:opacity-50`
const QUIET = `${PILL} ${PILL_QUIET} disabled:opacity-50`
const LINK = 'text-[13px] font-medium text-muted-foreground hover:text-foreground'

function when(iso: string) {
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Threaded comments for any commentable resource (documents, budgets, …).
 * The comment actions are resource-generic; `resourceType` must be one of
 * the values in the comments_resource_type_check constraint.
 */
export function CommentsSection({
  resourceType,
  resourceId,
  comments,
  personId,
  isAdmin,
}: {
  resourceType: string
  resourceId: string
  comments: CommentWithAuthor[]
  personId: string
  isAdmin: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [newComment, setNewComment] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBody, setEditBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  const rootComments = comments.filter((c) => !c.parent_comment_id)
  const replies = (parentId: string) => comments.filter((c) => c.parent_comment_id === parentId)

  function handlePost(parentId?: string) {
    const body = parentId ? editBody : newComment
    if (!body.trim()) return

    setError(null)
    startTransition(async () => {
      const result = await addComment({
        resourceType,
        resourceId,
        body: body.trim(),
        parentCommentId: parentId,
      })
      if (!result.success) {
        setError('Your comment was not posted. Try again.')
        return
      }
      if (parentId) {
        setReplyTo(null)
        setEditBody('')
      } else {
        setNewComment('')
      }
      router.refresh()
    })
  }

  function handleResolve(commentId: string, isResolved: boolean) {
    setError(null)
    startTransition(async () => {
      const result = isResolved
        ? await unresolveComment({ commentId })
        : await resolveComment({ commentId })
      if (!result.success) setError('The comment was not updated. Try again.')
      router.refresh()
    })
  }

  function handleEdit(commentId: string) {
    setError(null)
    startTransition(async () => {
      const result = await editComment({ commentId, body: editBody.trim() })
      if (!result.success) {
        setError('Your edit was not saved. Try again.')
        return
      }
      setEditingId(null)
      setEditBody('')
      router.refresh()
    })
  }

  function handleDelete(commentId: string) {
    setError(null)
    startTransition(async () => {
      const result = await removeComment({ commentId })
      if (!result.success) setError('The comment was not deleted. Try again.')
      router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <h2 className="text-base font-semibold tracking-tight text-foreground">
        Comments{' '}
        <span className="text-sm font-normal text-muted-foreground">{comments.length}</span>
      </h2>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {rootComments.map((comment) => (
        <CommentThread
          key={comment.id}
          comment={comment}
          replies={replies(comment.id)}
          personId={personId}
          isAdmin={isAdmin}
          isPending={isPending}
          replyTo={replyTo}
          editingId={editingId}
          editBody={editBody}
          onReply={(id) => {
            setReplyTo(id)
            setEditBody('')
          }}
          onCancelReply={() => setReplyTo(null)}
          onPostReply={(parentId) => handlePost(parentId)}
          onResolve={handleResolve}
          onStartEdit={(id, body) => {
            setEditingId(id)
            setEditBody(body)
          }}
          onCancelEdit={() => setEditingId(null)}
          onSaveEdit={handleEdit}
          onDelete={handleDelete}
          onEditBodyChange={setEditBody}
        />
      ))}

      {/* New root comment */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
        <textarea
          aria-label="Add a comment"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment"
          rows={2}
          className={INPUT}
        />
        <div className="flex justify-end">
          <button
            type="button"
            className={BRAND}
            disabled={isPending || !newComment.trim()}
            onClick={() => handlePost()}
          >
            Post comment
          </button>
        </div>
      </div>
    </div>
  )
}

function CommentThread({
  comment,
  replies,
  personId,
  isAdmin,
  isPending,
  replyTo,
  editingId,
  editBody,
  onReply,
  onCancelReply,
  onPostReply,
  onResolve,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onEditBodyChange,
}: {
  comment: CommentWithAuthor
  replies: CommentWithAuthor[]
  personId: string
  isAdmin: boolean
  isPending: boolean
  replyTo: string | null
  editingId: string | null
  editBody: string
  onReply: (id: string) => void
  onCancelReply: () => void
  onPostReply: (parentId: string) => void
  onResolve: (id: string, isResolved: boolean) => void
  onStartEdit: (id: string, body: string) => void
  onCancelEdit: () => void
  onSaveEdit: (id: string) => void
  onDelete: (id: string) => void
  onEditBodyChange: (body: string) => void
}) {
  const isAuthor = comment.created_by === personId
  const isResolved = !!comment.resolved_at

  const editor = (id: string) => (
    <div className="space-y-2 mt-1">
      <textarea
        aria-label="Edit comment"
        value={editBody}
        onChange={(e) => onEditBodyChange(e.target.value)}
        className={INPUT}
        rows={2}
      />
      <div className="flex gap-2">
        <button
          type="button"
          className={BRAND}
          disabled={isPending || !editBody.trim()}
          onClick={() => onSaveEdit(id)}
        >
          Save
        </button>
        <button type="button" className={QUIET} onClick={onCancelEdit}>
          Cancel
        </button>
      </div>
    </div>
  )

  return (
    <div className="rounded-2xl border border-border bg-card p-4 md:px-5 space-y-3">
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <span className="text-sm font-semibold text-foreground">{comment.author_name}</span>
          <span className="text-[13px] text-muted-foreground">{when(comment.created_at)}</span>
          {isResolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-300">
              <Check size={12} />
              Resolved
            </span>
          )}
        </div>
        {editingId === comment.id ? (
          editor(comment.id)
        ) : (
          <p
            className={`text-sm whitespace-pre-wrap ${isResolved ? 'text-muted-foreground' : 'text-foreground'}`}
          >
            {comment.body}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3.5">
        <button type="button" onClick={() => onReply(comment.id)} className={LINK}>
          Reply
        </button>
        {(isAdmin || isAuthor) && (
          <button
            type="button"
            onClick={() => onResolve(comment.id, isResolved)}
            disabled={isPending}
            className={LINK}
          >
            {isResolved ? 'Reopen' : 'Resolve'}
          </button>
        )}
        {isAuthor && editingId !== comment.id && (
          <button
            type="button"
            onClick={() => onStartEdit(comment.id, comment.body)}
            className={LINK}
          >
            Edit
          </button>
        )}
        {isAuthor && (
          <button
            type="button"
            onClick={() => onDelete(comment.id)}
            disabled={isPending}
            className="text-[13px] font-medium text-muted-foreground hover:text-destructive"
          >
            Delete
          </button>
        )}
      </div>

      {replies.length > 0 && (
        <div className="border-l-2 border-border pl-4 space-y-3">
          {replies.map((reply) => (
            <div key={reply.id}>
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className="text-sm font-semibold text-foreground">{reply.author_name}</span>
                <span className="text-[13px] text-muted-foreground">{when(reply.created_at)}</span>
              </div>
              {editingId === reply.id ? (
                editor(reply.id)
              ) : (
                <p className="text-sm text-foreground whitespace-pre-wrap">{reply.body}</p>
              )}
              {reply.created_by === personId && editingId !== reply.id && (
                <div className="flex gap-3.5 mt-1">
                  <button
                    type="button"
                    onClick={() => onStartEdit(reply.id, reply.body)}
                    className={LINK}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(reply.id)}
                    disabled={isPending}
                    className="text-[13px] font-medium text-muted-foreground hover:text-destructive"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {replyTo === comment.id && (
        <div className="space-y-2">
          <textarea
            aria-label="Write a reply"
            value={editBody}
            onChange={(e) => onEditBodyChange(e.target.value)}
            placeholder="Write a reply"
            rows={2}
            className={INPUT}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className={BRAND}
              disabled={isPending || !editBody.trim()}
              onClick={() => onPostReply(comment.id)}
            >
              Reply
            </button>
            <button type="button" className={QUIET} onClick={onCancelReply}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
