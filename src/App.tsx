import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Compass,
  Home,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { STARTER_COMMENTS, STARTER_REELS } from './data/starterReels';
import { CategoryFilter, CommentItem, FeedTab, ReelItem } from './types/reel';
import { makeSafeHandle } from './utils/formatters';
import { VideoCard } from './components/VideoCard';
import { CommentsPanel } from './components/CommentsPanel';
import { CreateReelModal, NewReelInput } from './components/CreateReelModal';
import { ExploreGrid } from './components/ExploreGrid';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'seconds' in val &&
    typeof (val as { seconds: number }).seconds === 'number'
  ) {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [activeTab, setActiveTab] = useState<FeedTab>('forYou');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');

  const [cloudVideos, setCloudVideos] = useState<ReelItem[]>([]);
  const [localBlobMap, setLocalBlobMap] = useState<Record<string, string>>({});
  const [cloudLikes, setCloudLikes] = useState<
    { id: string; videoId: string; userId: string }[]
  >([]);
  const [cloudComments, setCloudComments] = useState<CommentItem[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [savedVideoIds, setSavedVideoIds] = useState<Set<string>>(new Set());

  const [activeReelId, setActiveReelId] = useState<string>(STARTER_REELS[0].id);
  const [isMuted, setIsMuted] = useState(true);
  const [isMobileCommentsOpen, setIsMobileCommentsOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(
    () => window.location.pathname === '/privacy',
  );
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isPublishingReel, setIsPublishingReel] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // 1. Auth readiness gate & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (user) {
        try {
          const profileRef = doc(db, 'users', user.uid);
          const snap = await getDoc(profileRef);
          if (!snap.exists()) {
            const displayName =
              (user.displayName || 'Creator').trim().slice(0, 60) || 'Creator';
            await setDoc(profileRef, {
              uid: user.uid,
              displayName,
              handle: makeSafeHandle(user.displayName),
              photoUrl: (user.photoURL || '').slice(0, 500),
              bio: 'Short video creator on KlipLoop',
              visibility: 'public',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    });
    return unsub;
  }, []);

  // 2. Public Firestore listeners (videos, videoLikes, comments)
  useEffect(() => {
    const videosQuery = query(
      collection(db, 'videos'),
      where('visibility', '==', 'public'),
      limit(30),
    );
    const unsubVideos = onSnapshot(
      videosQuery,
      (snapshot) => {
        const items: ReelItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Creator'),
            authorHandle: String(data.authorHandle || '@creator'),
            authorAvatar: String(data.authorAvatar || ''),
            caption: String(data.caption || ''),
            soundTitle: String(data.soundTitle || 'Original Audio'),
            category: (data.category || 'For You') as ReelItem['category'],
            mediaType: (data.mediaType === 'video' ? 'video' : 'motion'),
            videoUrl: String(data.videoUrl || ''),
            themePreset: (data.themePreset || 'amber') as ReelItem['themePreset'],
            durationSec: Number(data.durationSec || 15),
            baseLikesCount: 0,
            createdAtMs: timestampToMs(data.createdAt),
            isStarter: false,
            bpm: 96,
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudVideos(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'videos'),
    );

    const likesQuery = query(
      collection(db, 'videoLikes'),
      where('status', '==', 'active'),
      limit(250),
    );
    const unsubLikes = onSnapshot(
      likesQuery,
      (snapshot) => {
        setCloudLikes(
          snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              videoId: String(data.videoId || ''),
              userId: String(data.userId || ''),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'videoLikes'),
    );

    const commentsQuery = query(
      collection(db, 'comments'),
      where('status', '==', 'visible'),
      limit(200),
    );
    const unsubComments = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const items: CommentItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            videoId: String(data.videoId || ''),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'User'),
            authorHandle: String(data.authorHandle || '@user'),
            authorAvatar: String(data.authorAvatar || ''),
            text: String(data.text || ''),
            createdAtMs: timestampToMs(data.createdAt),
            isStarter: false,
          };
        });
        items.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudComments(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'comments'),
    );

    return () => {
      unsubVideos();
      unsubLikes();
      unsubComments();
    };
  }, []);

  // 3. Authenticated user collections (following, savedVideos)
  const uid = currentUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setFollowingIds(new Set());
      setSavedVideoIds(new Set());
      return;
    }

    const followingQuery = query(
      collection(db, 'users', uid, 'following'),
      limit(100),
    );
    const unsubFollowing = onSnapshot(
      followingQuery,
      (snapshot) => {
        setFollowingIds(new Set(snapshot.docs.map((d) => d.id)));
      },
      (error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${uid}/following`,
        ),
    );

    const savedQuery = query(
      collection(db, 'users', uid, 'savedVideos'),
      limit(100),
    );
    const unsubSaved = onSnapshot(
      savedQuery,
      (snapshot) => {
        setSavedVideoIds(new Set(snapshot.docs.map((d) => d.id)));
      },
      (error) =>
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${uid}/savedVideos`,
        ),
    );

    return () => {
      unsubFollowing();
      unsubSaved();
    };
  }, [authReady, uid]);

  // Combine user-posted cloud videos + curated starter reels
  const allReels = useMemo(() => {
    const mergedCloud = cloudVideos.map((v) =>
      localBlobMap[v.id] ? { ...v, videoUrl: localBlobMap[v.id] } : v,
    );
    return [...mergedCloud, ...STARTER_REELS];
  }, [cloudVideos, localBlobMap]);

  // Filtered reels for current tab
  const visibleFeedReels = useMemo(() => {
    if (activeTab === 'following') {
      const followed = allReels.filter((r) => followingIds.has(r.authorId));
      return followed;
    }
    return allReels;
  }, [allReels, activeTab, followingIds]);

  const exploreReels = useMemo(() => {
    const base =
      activeTab === 'saved'
        ? allReels.filter((r) => savedVideoIds.has(r.id))
        : allReels;
    if (categoryFilter === 'All') return base;
    return base.filter((r) => r.category === categoryFilter);
  }, [allReels, activeTab, categoryFilter, savedVideoIds]);

  // Keep activeReelId synchronized with visibleFeedReels
  useEffect(() => {
    if (
      visibleFeedReels.length > 0 &&
      !visibleFeedReels.some((r) => r.id === activeReelId)
    ) {
      setActiveReelId(visibleFeedReels[0].id);
    }
  }, [visibleFeedReels, activeReelId]);

  // Deep link ?reel=id support on initial mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('reel');
    if (targetId && allReels.some((r) => r.id === targetId)) {
      setActiveReelId(targetId);
      window.setTimeout(() => {
        slideRefs.current[targetId]?.scrollIntoView({ behavior: 'auto' });
      }, 100);
    }
  }, [allReels]);

  // Observe which snap-scroll slide is currently centered in viewport
  useEffect(() => {
    if (activeTab === 'explore' || activeTab === 'saved') return;
    const container = feedContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const id = entry.target.getAttribute('data-reel-id');
            if (id) setActiveReelId(id);
          }
        }
      },
      { root: container, threshold: 0.6 },
    );

    for (const reel of visibleFeedReels) {
      const el = slideRefs.current[reel.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [visibleFeedReels, activeTab]);

  // Keyboard navigation (ArrowUp / ArrowDown)
  const stepReel = useCallback(
    (direction: -1 | 1) => {
      const idx = visibleFeedReels.findIndex((r) => r.id === activeReelId);
      if (idx === -1) return;
      const nextIdx = Math.min(
        visibleFeedReels.length - 1,
        Math.max(0, idx + direction),
      );
      const nextReel = visibleFeedReels[nextIdx];
      if (nextReel && nextReel.id !== activeReelId) {
        setActiveReelId(nextReel.id);
        slideRefs.current[nextReel.id]?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [visibleFeedReels, activeReelId],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (isCreateModalOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepReel(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepReel(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepReel, isCreateModalOpen]);

  // Derived metrics maps
  const likesByVideo = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const like of cloudLikes) {
      if (!map.has(like.videoId)) map.set(like.videoId, new Set());
      map.get(like.videoId)!.add(like.userId);
    }
    return map;
  }, [cloudLikes]);

  const commentsByVideo = useMemo(() => {
    const map = new Map<string, CommentItem[]>();
    const combined = [...cloudComments, ...STARTER_COMMENTS];
    for (const comment of combined) {
      if (!map.has(comment.videoId)) map.set(comment.videoId, []);
      map.get(comment.videoId)!.push(comment);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }
    return map;
  }, [cloudComments]);

  const getLikesCount = useCallback(
    (reel: ReelItem) => {
      const cloudCount = likesByVideo.get(reel.id)?.size || 0;
      return reel.baseLikesCount + cloudCount;
    },
    [likesByVideo],
  );

  const getIsLiked = useCallback(
    (reelId: string) => {
      if (!uid) return false;
      return Boolean(likesByVideo.get(reelId)?.has(uid));
    },
    [likesByVideo, uid],
  );

  const getCommentsForVideo = useCallback(
    (reelId: string) => commentsByVideo.get(reelId) || [],
    [commentsByVideo],
  );

  // Handlers
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in successfully');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out');
  };

  const requireSignedInUser = async (): Promise<User | null> => {
    if (currentUser) return currentUser;
    showToast('Sign in with Google to like, comment, or post');
    return null;
  };

  const handleToggleLike = async (reel: ReelItem) => {
    const user = await requireSignedInUser();
    if (!user) return;

    const likeId = `${reel.id}_${user.uid}`;
    const likeRef = doc(db, 'videoLikes', likeId);
    const alreadyLiked = getIsLiked(reel.id);

    try {
      if (reel.isStarter) {
        if (alreadyLiked) {
          await deleteDoc(likeRef);
        } else {
          await setDoc(likeRef, {
            videoId: reel.id,
            userId: user.uid,
            status: 'active',
            createdAt: serverTimestamp(),
          });
        }
      } else {
        const videoRef = doc(db, 'videos', reel.id);
        const batch = writeBatch(db);
        if (alreadyLiked) {
          batch.delete(likeRef);
          batch.update(videoRef, {
            likesCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(likeRef, {
            videoId: reel.id,
            userId: user.uid,
            status: 'active',
            createdAt: serverTimestamp(),
          });
          batch.update(videoRef, {
            likesCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `videoLikes/${likeId}`);
    }
  };

  const handleAddComment = async (videoId: string, text: string) => {
    const user = await requireSignedInUser();
    if (!user) return;

    const cleanText = text.trim().slice(0, 300);
    if (!cleanText) return;

    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const commentRef = doc(db, 'comments', commentId);
    setIsSubmittingComment(true);
    try {
      await setDoc(commentRef, {
        id: commentId,
        videoId,
        authorId: user.uid,
        authorName: (user.displayName || 'Creator').slice(0, 60),
        authorHandle: makeSafeHandle(user.displayName),
        authorAvatar: (user.photoURL || '').slice(0, 500),
        text: cleanText,
        status: 'visible',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `comments/${commentId}`);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'comments', commentId));
      showToast('Comment deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `comments/${commentId}`);
    }
  };

  const handleToggleSave = async (reel: ReelItem) => {
    const user = await requireSignedInUser();
    if (!user) return;

    const saveRef = doc(db, 'users', user.uid, 'savedVideos', reel.id);
    const isSaved = savedVideoIds.has(reel.id);
    try {
      if (isSaved) {
        await deleteDoc(saveRef);
        showToast('Removed from Saved');
      } else {
        await setDoc(saveRef, {
          videoId: reel.id,
          createdAt: serverTimestamp(),
        });
        showToast('Saved to bookmarks');
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${user.uid}/savedVideos/${reel.id}`,
      );
    }
  };

  const handleToggleFollow = async (reel: ReelItem) => {
    const user = await requireSignedInUser();
    if (!user) return;

    const followRef = doc(db, 'users', user.uid, 'following', reel.authorId);
    const isFollowing = followingIds.has(reel.authorId);
    try {
      if (isFollowing) {
        await deleteDoc(followRef);
        showToast(`Unfollowed ${reel.authorHandle}`);
      } else {
        await setDoc(followRef, {
          targetId: reel.authorId,
          targetName: reel.authorName.slice(0, 60),
          targetHandle: reel.authorHandle.slice(0, 40),
          createdAt: serverTimestamp(),
        });
        showToast(`Following ${reel.authorHandle}`);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `users/${user.uid}/following/${reel.authorId}`,
      );
    }
  };

  const handlePublishReel = async (input: NewReelInput) => {
    const user = await requireSignedInUser();
    if (!user) return;

    const videoId = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setIsPublishingReel(true);
    try {
      if (input.localBlobUrl) {
        setLocalBlobMap((prev) => ({
          ...prev,
          [videoId]: input.localBlobUrl!,
        }));
      }

      await setDoc(doc(db, 'videos', videoId), {
        id: videoId,
        authorId: user.uid,
        authorName: (user.displayName || 'Creator').slice(0, 60),
        authorHandle: makeSafeHandle(user.displayName),
        authorAvatar: (user.photoURL || '').slice(0, 500),
        caption: input.caption.slice(0, 280),
        soundTitle: input.soundTitle.slice(0, 80),
        category: input.category,
        mediaType: input.mediaType,
        videoUrl: input.videoUrl.slice(0, 500),
        themePreset: input.themePreset,
        durationSec: input.durationSec,
        likesCount: 0,
        commentsCount: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setActiveTab('forYou');
      setActiveReelId(videoId);
      showToast('Your short clip is live!');
      window.setTimeout(() => {
        slideRefs.current[videoId]?.scrollIntoView({ behavior: 'smooth' });
      }, 160);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `videos/${videoId}`);
    } finally {
      setIsPublishingReel(false);
    }
  };

  const handleDeleteReel = async (reel: ReelItem) => {
    if (!currentUser || reel.authorId !== currentUser.uid || reel.isStarter) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'videos', reel.id));
      showToast('Clip removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `videos/${reel.id}`);
    }
  };

  const handleShareReel = async (reel: ReelItem) => {
    const shareUrl = `${window.location.origin}/?reel=${reel.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Clip link copied to clipboard');
    } catch {
      showToast(`Share link: ?reel=${reel.id}`);
    }
  };

  const handleSelectFromGrid = (reelId: string) => {
    setActiveTab('forYou');
    setActiveReelId(reelId);
    window.setTimeout(() => {
      slideRefs.current[reelId]?.scrollIntoView({ behavior: 'auto' });
    }, 80);
  };

  const activeReel = useMemo(
    () => allReels.find((r) => r.id === activeReelId) || allReels[0] || null,
    [allReels, activeReelId],
  );

  const activeIndex = visibleFeedReels.findIndex((r) => r.id === activeReelId);

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-50 flex flex-col md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-56 lg:w-60 shrink-0 border-r border-zinc-900 bg-zinc-950 flex-col justify-between p-5">
        <div className="space-y-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('forYou');
            }}
            className="font-display text-2xl font-extrabold tracking-tight text-white block whitespace-nowrap"
          >
            KlipLoop
          </a>

          <nav className="space-y-1.5" aria-label="Main feed navigation">
            <button
              type="button"
              onClick={() => setActiveTab('forYou')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'forYou'
                  ? 'bg-zinc-900 text-rose-400'
                  : 'text-zinc-300 hover:bg-zinc-900/60 hover:text-white'
              }`}
            >
              <Home className="w-5 h-5 shrink-0" />
              <span>For You</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('following')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'following'
                  ? 'bg-zinc-900 text-rose-400'
                  : 'text-zinc-300 hover:bg-zinc-900/60 hover:text-white'
              }`}
            >
              <Users className="w-5 h-5 shrink-0" />
              <span>Following</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'explore'
                  ? 'bg-zinc-900 text-rose-400'
                  : 'text-zinc-300 hover:bg-zinc-900/60 hover:text-white'
              }`}
            >
              <Compass className="w-5 h-5 shrink-0" />
              <span>Explore</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'saved'
                  ? 'bg-zinc-900 text-rose-400'
                  : 'text-zinc-300 hover:bg-zinc-900/60 hover:text-white'
              }`}
            >
              <Bookmark className="w-5 h-5 shrink-0" />
              <span>Saved</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                void handleSignIn();
                return;
              }
              setIsCreateModalOpen(true);
            }}
            className="w-full min-h-[44px] px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Post Clip</span>
          </button>
        </div>

        {/* Account & Install Section */}
        <div className="pt-4 border-t border-zinc-900 space-y-3">
          <PWAInstallButton />
          {currentUser ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-zinc-700 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {(currentUser.displayName || 'C').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {currentUser.displayName || 'Creator'}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">
                    {makeSafeHandle(currentUser.displayName)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 text-rose-400" />
              <span>Sign In</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsPrivacyOpen(true)}
            className="w-full py-1.5 px-2 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Bar (height: 44px) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 h-11 px-4 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent">
        <span className="font-display text-base font-bold text-white tracking-tight whitespace-nowrap shrink-0">
          KlipLoop
        </span>

        <div className="flex items-center gap-4 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('following')}
            className={`whitespace-nowrap transition-colors ${
              activeTab === 'following'
                ? 'text-white underline underline-offset-4 decoration-rose-500 decoration-2'
                : 'text-zinc-300'
            }`}
          >
            Following
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('forYou')}
            className={`whitespace-nowrap transition-colors ${
              activeTab === 'forYou'
                ? 'text-white underline underline-offset-4 decoration-rose-500 decoration-2'
                : 'text-zinc-300'
            }`}
          >
            For You
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setIsPrivacyOpen(true)}
            aria-label="Privacy Policy"
            title="Privacy Policy"
            className="w-8 h-8 rounded-lg bg-black/50 backdrop-blur-md border border-white/10 text-zinc-200 hover:text-white flex items-center justify-center shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              currentUser ? void handleSignOut() : void handleSignIn()
            }
            className="text-xs font-semibold text-white bg-black/50 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-white/10 whitespace-nowrap shrink-0"
          >
            {currentUser ? 'Sign Out' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex">
        {activeTab === 'explore' || activeTab === 'saved' ? (
          <div className="flex-1 overflow-y-auto pb-20 md:pb-8">
            <ExploreGrid
              title={activeTab === 'saved' ? 'Saved Clips' : 'Explore Clips'}
              reels={exploreReels}
              categoryFilter={categoryFilter}
              onSelectCategory={setCategoryFilter}
              getLikesCount={getLikesCount}
              getCommentsCount={(r) => getCommentsForVideo(r.id).length}
              onSelectReel={handleSelectFromGrid}
              showCategoryBar={activeTab === 'explore'}
              emptyMessage={
                activeTab === 'saved'
                  ? currentUser
                    ? 'You have not bookmarked any short videos yet.'
                    : 'Sign in with Google to save and view bookmarked clips.'
                  : 'No clips match this category yet.'
              }
            />
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center md:gap-6 lg:gap-8 md:px-6 lg:px-10 md:py-4 h-[calc(100dvh-52px)] md:h-[100dvh] overflow-hidden">
            {/* Vertical Video Feed Stage */}
            <div className="relative flex items-center gap-3 h-full w-full md:w-auto justify-center">
              {visibleFeedReels.length === 0 ? (
                <div className="w-full max-w-[400px] aspect-[9/16] max-h-[820px] rounded-2xl border border-zinc-800 bg-zinc-900/70 flex flex-col items-center justify-center p-8 text-center space-y-4">
                  <Users className="w-10 h-10 text-zinc-500" />
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-semibold text-white">
                      No followed creators yet
                    </h2>
                    <p className="text-sm text-zinc-400">
                      Follow creators on the For You feed to see their short
                      videos here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('forYou')}
                    className="min-h-[44px] px-5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold transition-colors"
                  >
                    Browse For You
                  </button>
                </div>
              ) : (
                <div
                  ref={feedContainerRef}
                  className="w-full h-full md:w-[min(420px,calc((100dvh-2rem)*9/16))] md:h-[calc(100dvh-2rem)] md:max-h-[820px] overflow-y-scroll snap-y snap-mandatory no-scrollbar"
                >
                  {visibleFeedReels.map((reel) => (
                    <div
                      key={reel.id}
                      data-reel-id={reel.id}
                      ref={(el) => {
                        slideRefs.current[reel.id] = el;
                      }}
                      className="w-full h-full snap-start snap-always flex items-center justify-center"
                    >
                      <VideoCard
                        reel={reel}
                        isActive={reel.id === activeReelId}
                        isMuted={isMuted}
                        isLiked={getIsLiked(reel.id)}
                        isSaved={savedVideoIds.has(reel.id)}
                        isFollowing={followingIds.has(reel.authorId)}
                        isOwnVideo={
                          Boolean(currentUser?.uid) &&
                          currentUser?.uid === reel.authorId &&
                          !reel.isStarter
                        }
                        likesCount={getLikesCount(reel)}
                        commentsCount={getCommentsForVideo(reel.id).length}
                        onToggleMute={() => setIsMuted((m) => !m)}
                        onToggleLike={handleToggleLike}
                        onOpenComments={() => setIsMobileCommentsOpen(true)}
                        onToggleSave={handleToggleSave}
                        onToggleFollow={handleToggleFollow}
                        onShare={handleShareReel}
                        onDelete={handleDeleteReel}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Desktop Up / Down Stepper */}
              {visibleFeedReels.length > 1 && (
                <div className="hidden md:flex flex-col gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepReel(-1)}
                    disabled={activeIndex <= 0}
                    aria-label="Previous video"
                    className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-800 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepReel(1)}
                    disabled={
                      activeIndex === -1 ||
                      activeIndex >= visibleFeedReels.length - 1
                    }
                    aria-label="Next video"
                    className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-800 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Live Comments Panel */}
            <aside className="hidden lg:block w-[370px] xl:w-[410px] h-[calc(100dvh-2rem)] max-h-[820px] shrink-0">
              <CommentsPanel
                variant="desktop"
                reel={activeReel}
                comments={activeReel ? getCommentsForVideo(activeReel.id) : []}
                likesCount={activeReel ? getLikesCount(activeReel) : 0}
                isLiked={activeReel ? getIsLiked(activeReel.id) : false}
                currentUser={currentUser}
                isSubmitting={isSubmittingComment}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onToggleLike={handleToggleLike}
                onSignIn={() => void handleSignIn()}
              />
            </aside>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (height: 52px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[52px] bg-zinc-950/95 backdrop-blur-md border-t border-zinc-900 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('forYou')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'forYou' || activeTab === 'following'
              ? 'text-rose-400'
              : 'text-zinc-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'explore' ? 'text-rose-400' : 'text-zinc-400'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              void handleSignIn();
              return;
            }
            setIsCreateModalOpen(true);
          }}
          aria-label="Post new clip"
          className="h-full flex items-center justify-center"
        >
          <span className="w-11 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center shadow">
            <Plus className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'saved' ? 'text-rose-400' : 'text-zinc-400'
          }`}
        >
          <Bookmark className="w-5 h-5" />
          <span>Saved</span>
        </button>
      </nav>

      {/* Mobile Comments Slide-Up Bottom Sheet */}
      {isMobileCommentsOpen && activeReel && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end"
          onClick={() => setIsMobileCommentsOpen(false)}
        >
          <div className="w-full" onClick={(e) => e.stopPropagation()}>
            <CommentsPanel
              variant="mobile"
              reel={activeReel}
              comments={getCommentsForVideo(activeReel.id)}
              likesCount={getLikesCount(activeReel)}
              isLiked={getIsLiked(activeReel.id)}
              currentUser={currentUser}
              isSubmitting={isSubmittingComment}
              onAddComment={handleAddComment}
              onDeleteComment={handleDeleteComment}
              onToggleLike={handleToggleLike}
              onSignIn={() => void handleSignIn()}
              onCloseMobile={() => setIsMobileCommentsOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Create Short Video Modal */}
      <CreateReelModal
        isOpen={isCreateModalOpen}
        isSubmitting={isPublishingReel}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handlePublishReel}
      />

      <PrivacyPolicyModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />

      <OfflineIndicator />

      {/* Non-blocking Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-white shadow-xl whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
