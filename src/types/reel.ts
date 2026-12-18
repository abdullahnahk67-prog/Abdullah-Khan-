export type FeedTab = 'forYou' | 'following' | 'explore' | 'saved';

export type CategoryFilter =
  | 'All'
  | 'For You'
  | 'Food'
  | 'Travel'
  | 'Music'
  | 'Sports'
  | 'Art'
  | 'Tech';

export type ThemePreset =
  | 'amber'
  | 'emerald'
  | 'slate'
  | 'rose'
  | 'indigo'
  | 'stone';

export interface ReelItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  caption: string;
  soundTitle: string;
  category: Exclude<CategoryFilter, 'All'>;
  mediaType: 'video' | 'motion';
  videoUrl: string;
  coverImage?: string;
  themePreset: ThemePreset;
  durationSec: number;
  baseLikesCount: number;
  createdAtMs: number;
  isStarter?: boolean;
  bpm?: number;
}

export interface CommentItem {
  id: string;
  videoId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  text: string;
  createdAtMs: number;
  isStarter?: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  photoUrl: string;
  bio: string;
}
