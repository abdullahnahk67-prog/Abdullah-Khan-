import { ThemePreset } from '../types/reel';

export function formatCompactCount(count: number): string {
  const safe = Math.max(0, count);
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(safe);
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d`;
  return new Date(timestampMs).toLocaleDateString();
}

export function makeSafeHandle(displayName: string | null | undefined): string {
  const raw = (displayName || 'creator')
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 24);
  return `@${raw || 'creator'}`;
}

export const THEME_BACKDROPS: Record<
  ThemePreset,
  { label: string; gradient: string; accent: string }
> = {
  amber: {
    label: 'Warm Amber',
    gradient: 'from-amber-950 via-stone-900 to-zinc-950',
    accent: 'text-amber-300',
  },
  emerald: {
    label: 'Alpine Pine',
    gradient: 'from-emerald-950 via-zinc-900 to-stone-950',
    accent: 'text-emerald-300',
  },
  slate: {
    label: 'Dusk Slate',
    gradient: 'from-slate-900 via-zinc-900 to-neutral-950',
    accent: 'text-sky-300',
  },
  rose: {
    label: 'Terracotta Clay',
    gradient: 'from-rose-950 via-stone-900 to-zinc-950',
    accent: 'text-rose-300',
  },
  indigo: {
    label: 'Studio Night',
    gradient: 'from-indigo-950 via-zinc-900 to-neutral-950',
    accent: 'text-indigo-300',
  },
  stone: {
    label: 'Espresso Roast',
    gradient: 'from-stone-800 via-neutral-900 to-zinc-950',
    accent: 'text-stone-300',
  },
};
