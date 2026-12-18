import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
    >
      <div
        className="w-full max-w-lg max-h-[85dvh] rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-rose-400 shrink-0" />
            <h2
              id="privacy-policy-title"
              className="font-display text-base font-bold text-white"
            >
              Privacy Policy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="w-9 h-9 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-300 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm text-zinc-300 leading-relaxed">
          <p className="text-xs text-zinc-400">
            Effective Date: December 17, 2026 &middot; KlipLoop (Pak tok)
          </p>

          <p>
            KlipLoop respects your privacy. This policy explains what data is
            used when you browse, sign in, like, comment, or share short clips.
          </p>

          <div className="space-y-1.5">
            <h3 className="font-semibold text-white">1. Information Collected</h3>
            <ul className="list-disc pl-5 space-y-1 text-zinc-400">
              <li>
                <span className="text-zinc-200">Google Sign-In:</span> Display
                name, profile photo, email, and user ID via Firebase
                Authentication when you choose to sign in.
              </li>
              <li>
                <span className="text-zinc-200">User Content:</span> Clips,
                captions, comments, likes, bookmarks, and followed creators
                stored in Cloud Firestore.
              </li>
              <li>
                <span className="text-zinc-200">Offline Cache:</span> App shell
                assets stored locally for offline PWA support.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold text-white">2. How Data Is Used</h3>
            <p className="text-zinc-400">
              Data is used solely to run the video feed, display your creator
              profile on your posts and comments, and sync your likes and saved
              clips. We never sell your personal data.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold text-white">
              3. Data Removal &amp; Deletion
            </h3>
            <p className="text-zinc-400">
              You can delete your own clips and comments directly in the app at
              any time. For full account data deletion requests, contact the
              developer email listed on our Google Play Store page.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between gap-3">
          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-rose-400 hover:text-rose-300 inline-flex items-center gap-1.5"
          >
            <span>Open standalone /privacy.html</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
