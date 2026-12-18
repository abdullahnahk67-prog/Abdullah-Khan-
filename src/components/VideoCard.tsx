import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageCircle,
  Music,
  Pause,
  Play,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ReelItem } from '../types/reel';
import {
  formatCompactCount,
  formatDuration,
  THEME_BACKDROPS,
} from '../utils/formatters';
import { soundEngine } from '../utils/soundEngine';

interface VideoCardProps {
  reel: ReelItem;
  isActive: boolean;
  isMuted: boolean;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  isOwnVideo: boolean;
  likesCount: number;
  commentsCount: number;
  onToggleMute: () => void;
  onToggleLike: (reel: ReelItem) => void;
  onOpenComments: (reel: ReelItem) => void;
  onToggleSave: (reel: ReelItem) => void;
  onToggleFollow: (reel: ReelItem) => void;
  onShare: (reel: ReelItem) => void;
  onDelete?: (reel: ReelItem) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  reel,
  isActive,
  isMuted,
  isLiked,
  isSaved,
  isFollowing,
  isOwnVideo,
  likesCount,
  commentsCount,
  onToggleMute,
  onToggleLike,
  onOpenComments,
  onToggleSave,
  onToggleFollow,
  onShare,
  onDelete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [burstHearts, setBurstHearts] = useState<
    { id: number; x: number; y: number }[]
  >([]);

  const hasPlayableVideo =
    reel.mediaType === 'video' && Boolean(reel.videoUrl) && !videoFailed;
  const backdrop = THEME_BACKDROPS[reel.themePreset] || THEME_BACKDROPS.amber;

  // Reset playback state when switching active reel
  useEffect(() => {
    if (isActive) {
      setIsPlaying(true);
      setElapsedSec(0);
    } else {
      setIsPlaying(false);
    }
  }, [isActive, reel.id]);

  // Manage real <video> element play/pause & mute
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !hasPlayableVideo) return;
    el.muted = isMuted;
    if (isActive && isPlaying) {
      el.play().catch(() => {
        // Autoplay with audio might be restricted until user interacts
      });
    } else {
      el.pause();
    }
  }, [isActive, isPlaying, isMuted, hasPlayableVideo]);

  // Manage synthetic motion reel timer & ambient sound engine
  useEffect(() => {
    if (!isActive || !isPlaying) {
      if (isActive) soundEngine.stop();
      return;
    }

    if (!hasPlayableVideo) {
      if (!isMuted) {
        soundEngine.start(reel.themePreset, reel.bpm || 96);
      } else {
        soundEngine.stop();
      }

      const interval = window.setInterval(() => {
        setElapsedSec((prev) => {
          const next = prev + 0.1;
          return next >= reel.durationSec ? 0 : next;
        });
      }, 100);

      return () => {
        window.clearInterval(interval);
        soundEngine.stop();
      };
    }

    return () => {
      soundEngine.stop();
    };
  }, [
    isActive,
    isPlaying,
    isMuted,
    hasPlayableVideo,
    reel.durationSec,
    reel.themePreset,
    reel.bpm,
  ]);

  const handleStagePointerUp = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (now - lastTapRef.current < 280) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;

      const heartId = Date.now() + Math.random();
      setBurstHearts((prev) => [...prev, { id: heartId, x, y }]);
      window.setTimeout(() => {
        setBurstHearts((prev) => prev.filter((item) => item.id !== heartId));
      }, 750);

      if (!isLiked) {
        onToggleLike(reel);
      }
    } else {
      lastTapRef.current = now;
      singleTapTimerRef.current = window.setTimeout(() => {
        setIsPlaying((prev) => !prev);
        singleTapTimerRef.current = null;
      }, 240);
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextSec = Number(e.target.value);
    setElapsedSec(nextSec);
    if (videoRef.current && hasPlayableVideo) {
      videoRef.current.currentTime = nextSec;
    }
  };

  const progressPct = Math.min(
    100,
    Math.max(0, (elapsedSec / Math.max(1, reel.durationSec)) * 100),
  );

  return (
    <article
      className="relative w-full h-full flex items-center justify-center select-none overflow-hidden bg-zinc-950 md:rounded-2xl md:border md:border-zinc-800/80 shadow-2xl"
      aria-label={`Short video by ${reel.authorHandle}`}
    >
      {/* Visual Stage */}
      <div
        onClick={handleStagePointerUp}
        className="relative w-full h-full cursor-pointer overflow-hidden"
      >
        {hasPlayableVideo ? (
          <video
            ref={videoRef}
            src={reel.videoUrl}
            loop
            playsInline
            muted={isMuted}
            onTimeUpdate={() => {
              if (videoRef.current) {
                setElapsedSec(videoRef.current.currentTime);
              }
            }}
            onError={() => setVideoFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className={`relative w-full h-full bg-gradient-to-br ${backdrop.gradient}`}
          >
            {reel.coverImage && !imgFailed ? (
              <img
                src={reel.coverImage}
                alt={reel.caption}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`w-full h-full object-cover transition-transform duration-500 ${
                  isActive && isPlaying ? 'animate-ken-burns' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                <Music className={`w-12 h-12 mb-4 ${backdrop.accent}`} />
                <p className="font-display text-xl font-semibold text-white max-w-xs text-balance">
                  {reel.caption}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Top & Bottom Measured Contrast Scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/25 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />

        {/* Paused Center Indicator */}
        {!isPlaying && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center">
              <Play className="w-7 h-7 text-white fill-white ml-0.5" />
            </div>
          </div>
        )}

        {/* Double-Tap Heart Burst */}
        {burstHearts.map((heart) => (
          <div
            key={heart.id}
            style={{ left: heart.x - 40, top: heart.y - 40 }}
            className="pointer-events-none absolute w-20 h-20 flex items-center justify-center animate-heart-pop z-20"
          >
            <Heart className="w-16 h-16 text-rose-500 fill-rose-500 drop-shadow-lg" />
          </div>
        ))}
      </div>

      {/* Top Overlay Controls (Mute + Play state + Delete if owner) */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-white flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4 text-rose-400" />
            )}
            <span className="whitespace-nowrap">
              {isMuted ? 'Muted' : 'Sound on'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {isOwnVideo && onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(reel);
              }}
              aria-label="Delete your clip"
              className="min-h-[44px] min-w-[44px] rounded-full bg-black/45 hover:bg-rose-600/80 backdrop-blur-md border border-white/10 text-white flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsPlaying((prev) => !prev);
            }}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="min-h-[44px] min-w-[44px] rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-white flex items-center justify-center transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom Creator Metadata & Caption (Zero Static Pills) */}
      <div className="absolute bottom-4 left-4 right-20 z-20 space-y-2.5 pointer-events-auto">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-display font-semibold text-base text-white tracking-tight">
            {reel.authorHandle}
          </span>
          <span className="text-zinc-400 text-xs" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-zinc-300 font-medium">
            {reel.category}
          </span>
          {!isOwnVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFollow(reel);
              }}
              className={`ml-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                isFollowing
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-rose-500 text-white hover:bg-rose-600'
              }`}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Follow</span>
                </>
              )}
            </button>
          )}
        </div>

        <p className="text-sm text-zinc-100 leading-relaxed line-clamp-3 max-w-md">
          {reel.caption}
        </p>

        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <Music className="w-3.5 h-3.5 shrink-0 text-zinc-200" />
          <span className="truncate max-w-[220px]">{reel.soundTitle}</span>
          {isActive && isPlaying && !isMuted && (
            <span
              className="flex items-end gap-0.5 h-3 ml-1"
              aria-hidden="true"
            >
              <span
                className="w-0.5 h-full bg-rose-400 rounded-full origin-bottom"
                style={{ animation: 'eqBar 0.7s ease-in-out infinite' }}
              />
              <span
                className="w-0.5 h-full bg-rose-400 rounded-full origin-bottom"
                style={{ animation: 'eqBar 0.55s ease-in-out 0.15s infinite' }}
              />
              <span
                className="w-0.5 h-full bg-rose-400 rounded-full origin-bottom"
                style={{ animation: 'eqBar 0.65s ease-in-out 0.3s infinite' }}
              />
            </span>
          )}
          <span className="text-zinc-400" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[11px] text-zinc-300 shrink-0">
            {formatDuration(elapsedSec)} / {formatDuration(reel.durationSec)}
          </span>
        </div>
      </div>

      {/* Right Thumb-Zone Action Stack */}
      <div className="absolute bottom-5 right-3 z-20 flex flex-col items-center gap-3.5 pointer-events-auto">
        {/* Creator Avatar */}
        <div className="relative mb-1">
          {reel.authorAvatar ? (
            <img
              src={reel.authorAvatar}
              alt={reel.authorName}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border-2 border-white/80"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-zinc-800 border-2 border-white/80 flex items-center justify-center font-display font-bold text-sm text-white">
              {reel.authorName.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>

        {/* Like Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(reel);
          }}
          aria-label={isLiked ? 'Unlike video' : 'Like video'}
          className="group flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
        >
          <span
            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition-transform active:scale-90 ${
              isLiked
                ? 'bg-rose-500/25 text-rose-500'
                : 'bg-black/45 text-white hover:bg-black/65'
            }`}
          >
            <Heart
              className={`w-6 h-6 transition-colors ${
                isLiked ? 'fill-rose-500 text-rose-500' : 'text-white'
              }`}
            />
          </span>
          <span className="font-mono tabular-nums text-xs font-semibold text-white drop-shadow">
            {formatCompactCount(likesCount)}
          </span>
        </button>

        {/* Comments Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenComments(reel);
          }}
          aria-label="Open comments"
          className="group flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
        >
          <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition-transform active:scale-90">
            <MessageCircle className="w-6 h-6" />
          </span>
          <span className="font-mono tabular-nums text-xs font-semibold text-white drop-shadow">
            {formatCompactCount(commentsCount)}
          </span>
        </button>

        {/* Save / Bookmark Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(reel);
          }}
          aria-label={isSaved ? 'Remove bookmark' : 'Save video'}
          className="group flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
        >
          <span
            className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-transform active:scale-90 ${
              isSaved
                ? 'bg-amber-400/25 text-amber-400'
                : 'bg-black/45 hover:bg-black/65 text-white'
            }`}
          >
            <Bookmark
              className={`w-5 h-5 ${
                isSaved ? 'fill-amber-400 text-amber-400' : 'text-white'
              }`}
            />
          </span>
          <span className="text-[11px] font-medium text-zinc-200 drop-shadow">
            {isSaved ? 'Saved' : 'Save'}
          </span>
        </button>

        {/* Share Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onShare(reel);
          }}
          aria-label="Share video"
          className="group flex flex-col items-center gap-1 min-w-[44px] min-h-[44px]"
        >
          <span className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition-transform active:scale-90">
            <Share2 className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-medium text-zinc-200 drop-shadow">
            Share
          </span>
        </button>
      </div>

      {/* Bottom Interactive Scrubber Track */}
      <div
        className="absolute bottom-0 inset-x-0 z-30 px-2 pb-1 group"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
          <div
            className="h-full bg-rose-500 transition-[width] duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={reel.durationSec}
          step={0.1}
          value={elapsedSec}
          onChange={handleScrub}
          aria-label="Seek video progress"
          className="absolute inset-0 w-full h-4 opacity-0 cursor-pointer"
        />
      </div>
    </article>
  );
};
