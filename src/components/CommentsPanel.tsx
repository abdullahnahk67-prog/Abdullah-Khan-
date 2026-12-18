import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Send, Trash2, X, Heart, MessageCircle } from 'lucide-react';
import { CommentItem, ReelItem } from '../types/reel';
import { formatCompactCount, formatRelativeTime } from '../utils/formatters';

interface CommentsPanelProps {
  reel: ReelItem | null;
  comments: CommentItem[];
  likesCount: number;
  isLiked: boolean;
  currentUser: User | null;
  isSubmitting: boolean;
  onAddComment: (videoId: string, text: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onToggleLike: (reel: ReelItem) => void;
  onSignIn: () => void;
  onCloseMobile?: () => void;
  variant: 'desktop' | 'mobile';
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  reel,
  comments,
  likesCount,
  isLiked,
  currentUser,
  isSubmitting,
  onAddComment,
  onDeleteComment,
  onToggleLike,
  onSignIn,
  onCloseMobile,
  variant,
}) => {
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!reel) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-zinc-500 text-sm">
        Select a video to view comments.
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (trimmed.length > 300) {
      setErrorMsg('Comments must be 300 characters or fewer.');
      return;
    }
    setErrorMsg('');
    try {
      await onAddComment(reel.id, trimmed);
      setDraft('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not post comment.',
      );
    }
  };

  return (
    <div
      className={`flex flex-col bg-zinc-900/95 text-zinc-100 ${
        variant === 'mobile'
          ? 'h-[78dvh] rounded-t-3xl border-t border-zinc-800 shadow-2xl'
          : 'h-full rounded-2xl border border-zinc-800/90'
      }`}
    >
      {/* Mobile Drag Handle */}
      {variant === 'mobile' && (
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>
      )}

      {/* Header */}
      <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <h2 className="font-display font-semibold text-base text-white truncate">
              Comments
            </h2>
            <span className="font-mono tabular-nums text-xs text-zinc-400">
              ({formatCompactCount(comments.length)})
            </span>
          </div>
          <p className="text-xs text-zinc-400 truncate mt-0.5">
            {reel.authorHandle} · {reel.soundTitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleLike(reel)}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isLiked
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`}
            />
            <span className="font-mono tabular-nums">
              {formatCompactCount(likesCount)}
            </span>
          </button>

          {variant === 'mobile' && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close comments"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Caption Summary on Desktop */}
      {variant === 'desktop' && (
        <div className="px-5 py-3.5 border-b border-zinc-800/80 bg-zinc-900/60 shrink-0">
          <p className="text-sm text-zinc-200 leading-relaxed">
            {reel.caption}
          </p>
        </div>
      )}

      {/* Comments Thread */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {comments.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-300">
              No comments yet
            </p>
            <p className="text-xs text-zinc-500">
              Be the first to share a reaction on this clip.
            </p>
          </div>
        ) : (
          comments.map((comment) => {
            const isAuthor =
              Boolean(currentUser?.uid) && currentUser?.uid === comment.authorId;
            return (
              <div
                key={comment.id}
                className="flex items-start gap-3 group"
              >
                {comment.authorAvatar ? (
                  <img
                    src={comment.authorAvatar}
                    alt={comment.authorName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5 border border-zinc-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-semibold text-zinc-200 shrink-0 mt-0.5">
                    {comment.authorName.slice(0, 1).toUpperCase()}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-200 truncate">
                      {comment.authorHandle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">
                      {formatRelativeTime(comment.createdAtMs)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-100 mt-1 break-words leading-snug">
                    {comment.text}
                  </p>
                </div>

                {isAuthor && !comment.isStarter && (
                  <button
                    type="button"
                    onClick={() => void onDeleteComment(comment.id)}
                    aria-label="Delete comment"
                    className="min-h-[36px] min-w-[36px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Composer Footer */}
      <div className="p-4 border-t border-zinc-800 bg-zinc-950/60 shrink-0">
        {errorMsg && (
          <p className="text-xs text-rose-400 mb-2">{errorMsg}</p>
        )}
        {currentUser ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={300}
              placeholder="Add a comment..."
              aria-label="Write a comment"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-zinc-800/90 border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500 transition-colors"
            />
            <button
              type="submit"
              disabled={isSubmitting || !draft.trim()}
              aria-label="Post comment"
              className="min-h-[44px] px-4 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Post</span>
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">
              Sign in to post comments and save likes.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
