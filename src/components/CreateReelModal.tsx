import React, { useState } from 'react';
import { Film, Music, Sparkles, Upload, X } from 'lucide-react';
import { CategoryFilter, ThemePreset } from '../types/reel';
import { THEME_BACKDROPS } from '../utils/formatters';

export interface NewReelInput {
  caption: string;
  soundTitle: string;
  category: Exclude<CategoryFilter, 'All'>;
  mediaType: 'video' | 'motion';
  videoUrl: string;
  localBlobUrl?: string;
  themePreset: ThemePreset;
  durationSec: number;
}

interface CreateReelModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: NewReelInput) => Promise<void>;
}

const CATEGORIES: Exclude<CategoryFilter, 'All'>[] = [
  'For You',
  'Food',
  'Travel',
  'Music',
  'Sports',
  'Art',
  'Tech',
];

const PRESETS: ThemePreset[] = [
  'amber',
  'emerald',
  'slate',
  'rose',
  'indigo',
  'stone',
];

export const CreateReelModal: React.FC<CreateReelModalProps> = ({
  isOpen,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [mediaType, setMediaType] = useState<'video' | 'motion'>('video');
  const [videoUrl, setVideoUrl] = useState('');
  const [localBlobUrl, setLocalBlobUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [soundTitle, setSoundTitle] = useState('Original Audio · Creator Mix');
  const [category, setCategory] =
    useState<Exclude<CategoryFilter, 'All'>>('For You');
  const [themePreset, setThemePreset] = useState<ThemePreset>('amber');
  const [durationSec, setDurationSec] = useState(15);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    setLocalBlobUrl(objUrl);
    setVideoUrl('');
    setMediaType('video');
    setErrorMsg('');

    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = objUrl;
    probe.onloadedmetadata = () => {
      const rounded = Math.min(120, Math.max(5, Math.round(probe.duration)));
      if (!Number.isNaN(rounded)) {
        setDurationSec(rounded);
      }
    };
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCaption = caption.trim();
    const cleanSound = soundTitle.trim();
    const cleanUrl = videoUrl.trim();

    if (!cleanCaption) {
      setErrorMsg('Please write a caption for your short clip.');
      return;
    }
    if (mediaType === 'video' && !cleanUrl && !localBlobUrl) {
      setErrorMsg(
        'Choose a video file, paste a direct video URL, or switch to Motion Clip.',
      );
      return;
    }
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      setErrorMsg('Video URL must start with http:// or https://');
      return;
    }

    setErrorMsg('');
    try {
      await onSubmit({
        caption: cleanCaption.slice(0, 280),
        soundTitle: (cleanSound || 'Original Audio').slice(0, 80),
        category,
        mediaType,
        videoUrl: cleanUrl.slice(0, 500),
        localBlobUrl: localBlobUrl || undefined,
        themePreset,
        durationSec: Math.min(120, Math.max(5, Math.round(durationSec))),
      });
      setCaption('');
      setVideoUrl('');
      setLocalBlobUrl('');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to publish clip.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Publish a short video"
    >
      <div className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-white">
            Post Short Video
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Format Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
            <button
              type="button"
              onClick={() => setMediaType('video')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                mediaType === 'video'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>Video File / URL</span>
            </button>
            <button
              type="button"
              onClick={() => setMediaType('motion')}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                mediaType === 'motion'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Motion Clip</span>
            </button>
          </div>

          {mediaType === 'video' ? (
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-zinc-300 block mb-1.5">
                  Select Video File (MP4 / WebM)
                </span>
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-zinc-700 hover:border-rose-500/70 bg-zinc-950/60 text-xs text-zinc-300 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-rose-400" />
                  <span>
                    {localBlobUrl
                      ? 'Video selected — click to replace'
                      : 'Choose short video from device'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </label>

              <div>
                <label className="text-xs font-medium text-zinc-300 block mb-1.5">
                  Or Direct Video URL (.mp4 / .webm)
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => {
                    setVideoUrl(e.target.value);
                    if (e.target.value) setLocalBlobUrl('');
                  }}
                  placeholder="https://example.com/clip.mp4"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <span className="text-xs font-medium text-zinc-300 block">
                Backdrop Mood
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PRESETS.map((preset) => {
                  const info = THEME_BACKDROPS[preset];
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setThemePreset(preset)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        themePreset === preset
                          ? 'border-rose-500 bg-zinc-800'
                          : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                      }`}
                    >
                      <div
                        className={`h-6 w-full rounded-md bg-gradient-to-br ${info.gradient} mb-1.5`}
                      />
                      <span className="text-xs text-zinc-200 font-medium block truncate">
                        {info.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Caption */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-300">
                Caption
              </label>
              <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                {caption.length}/280
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={280}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Describe what's happening in your short video..."
              className="w-full p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          {/* Category + Duration + Audio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-zinc-300 block mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<CategoryFilter, 'All'>)
                }
                className="w-full min-h-[42px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-rose-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-zinc-300 block mb-1.5">
                Duration (seconds)
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-300 block mb-1.5">
              Audio Track Label
            </label>
            <div className="relative">
              <Music className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={80}
                value={soundTitle}
                onChange={(e) => setSoundTitle(e.target.value)}
                className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[42px] px-5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Clip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
