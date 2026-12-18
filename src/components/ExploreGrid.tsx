import React from 'react';
import { Heart, MessageCircle, Play } from 'lucide-react';
import { CategoryFilter, ReelItem } from '../types/reel';
import {
  formatCompactCount,
  formatDuration,
  THEME_BACKDROPS,
} from '../utils/formatters';

interface ExploreGridProps {
  title: string;
  reels: ReelItem[];
  categoryFilter: CategoryFilter;
  onSelectCategory: (cat: CategoryFilter) => void;
  getLikesCount: (reel: ReelItem) => number;
  getCommentsCount: (reel: ReelItem) => number;
  onSelectReel: (reelId: string) => void;
  showCategoryBar?: boolean;
  emptyMessage: string;
}

const FILTER_OPTIONS: CategoryFilter[] = [
  'All',
  'Food',
  'Travel',
  'Music',
  'Sports',
  'Art',
  'Tech',
];

export const ExploreGrid: React.FC<ExploreGridProps> = ({
  title,
  reels,
  categoryFilter,
  onSelectCategory,
  getLikesCount,
  getCommentsCount,
  onSelectReel,
  showCategoryBar = true,
  emptyMessage,
}) => {
  return (
    <section className="w-full max-w-6xl mx-auto px-4 md:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-white tracking-tight">
          {title}
        </h1>

        {showCategoryBar && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {FILTER_OPTIONS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-rose-500 text-white'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {reels.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-12 text-center">
          <p className="text-sm text-zinc-400">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {reels.map((reel) => {
            const backdrop =
              THEME_BACKDROPS[reel.themePreset] || THEME_BACKDROPS.amber;
            return (
              <button
                key={reel.id}
                type="button"
                onClick={() => onSelectReel(reel.id)}
                className="group relative aspect-[9/16] w-full rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800/80 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {reel.coverImage ? (
                  <img
                    src={reel.coverImage}
                    alt={reel.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : reel.mediaType === 'video' && reel.videoUrl ? (
                  <video
                    src={reel.videoUrl}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className={`w-full h-full bg-gradient-to-br ${backdrop.gradient} p-4 flex items-center justify-center text-center`}
                  >
                    <p className="font-display text-sm font-semibold text-white line-clamp-4">
                      {reel.caption}
                    </p>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white opacity-90 group-hover:bg-rose-500 transition-colors">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </div>

                <div className="absolute inset-x-0 bottom-0 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                    <span className="font-semibold text-white truncate">
                      {reel.authorHandle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      {formatDuration(reel.durationSec)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-200 line-clamp-2 leading-snug">
                    {reel.caption}
                  </p>
                  <div className="flex items-center gap-3 pt-0.5 text-[11px] font-mono tabular-nums text-zinc-300">
                    <span className="flex items-center gap-1">
                      <Heart className="w-3 h-3 text-rose-400" />
                      {formatCompactCount(getLikesCount(reel))}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle className="w-3 h-3 text-zinc-300" />
                      {formatCompactCount(getCommentsCount(reel))}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
