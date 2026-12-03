import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Heart,
  MessageSquare,
  Send,
  Trash2,
  Plus,
  X,
  Lock,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAppData } from '../context/AppDataContext';
import { FORUM_CATEGORY_LABELS } from '../data/festiveData';
import { ForumCategory, ForumPost, ForumReply } from '../types';

interface ForumSectionProps {
  onOpenAuth: () => void;
}

export const ForumSection: React.FC<ForumSectionProps> = ({ onOpenAuth }) => {
  const { user, isVerifiedUser, isCloudAdmin, privateProfile, showToast } = useAppData();
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ForumCategory>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ForumCategory>('tips');
  const [submitting, setSubmitting] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [replyText, setReplyText] = useState('');
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  // Subscribe to forum posts when signed in
  useEffect(() => {
    if (!user) {
      setPosts([]);
      return;
    }

    const postsQuery = query(
      collection(db, 'forumPosts'),
      where('category', 'in', ['tips', 'recipes', 'english', 'traditions']),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(
      postsQuery,
      (snap) => {
        const list: ForumPost[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ForumPost, 'id'>),
        }));
        setPosts(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'forumPosts');
      }
    );

    return () => unsub();
  }, [user]);

  // Subscribe to replies for expanded post
  useEffect(() => {
    if (!user || !expandedPostId) {
      setReplies([]);
      return;
    }

    const repliesQuery = query(
      collection(db, 'forumPosts', expandedPostId, 'replies'),
      where('postId', '==', expandedPostId),
      orderBy('createdAt', 'asc')
    );

    const unsubReplies = onSnapshot(
      repliesQuery,
      (snap) => {
        setReplies(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ForumReply, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `forumPosts/${expandedPostId}/replies`);
      }
    );

    // Check current user's like status for this post
    const likeQuery = query(
      collection(db, 'forumPosts', expandedPostId, 'likes'),
      where('userId', '==', user.uid)
    );
    const unsubLike = onSnapshot(
      likeQuery,
      (snap) => {
        setLikedIds((prev) => ({ ...prev, [expandedPostId]: !snap.empty }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `forumPosts/${expandedPostId}/likes`);
      }
    );

    return () => {
      unsubReplies();
      unsubLike();
    };
  }, [user, expandedPostId]);

  const filteredPosts = useMemo(() => {
    if (categoryFilter === 'all') return posts;
    return posts.filter((p) => p.category === categoryFilter);
  }, [posts, categoryFilter]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerifiedUser) return;
    const cleanTitle = title.trim().slice(0, 140);
    const cleanContent = content.trim().slice(0, 2000);
    if (cleanTitle.length < 3 || cleanContent.length < 5) {
      showToast('A cím legalább 3, a szöveg legalább 5 karakter legyen.');
      return;
    }

    setSubmitting(true);
    const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'forumPosts', postId), {
        authorId: user.uid,
        authorName: (privateProfile?.displayName || user.displayName || 'Tanuló').slice(0, 60),
        category,
        title: cleanTitle,
        content: cleanContent,
        likesCount: 0,
        repliesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setContent('');
      setComposerOpen(false);
      showToast('Bejegyzés közzétéve a fórumon!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `forumPosts/${postId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (post: ForumPost) => {
    if (!user || !isVerifiedUser) return;
    const alreadyLiked = Boolean(likedIds[post.id]);
    const postRef = doc(db, 'forumPosts', post.id);
    const likeRef = doc(db, 'forumPosts', post.id, 'likes', user.uid);
    const batch = writeBatch(db);

    try {
      if (alreadyLiked) {
        batch.delete(likeRef);
        batch.update(postRef, {
          likesCount: Math.max(0, post.likesCount - 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          postId: post.id,
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          likesCount: post.likesCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedIds((prev) => ({ ...prev, [post.id]: !alreadyLiked }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `forumPosts/${post.id}/likes/${user.uid}`);
    }
  };

  const handleSendReply = async (post: ForumPost) => {
    if (!user || !isVerifiedUser) return;
    const clean = replyText.trim().slice(0, 1000);
    if (!clean) return;
    const replyId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const batch = writeBatch(db);
    try {
      batch.set(doc(db, 'forumPosts', post.id, 'replies', replyId), {
        postId: post.id,
        authorId: user.uid,
        authorName: (privateProfile?.displayName || user.displayName || 'Tanuló').slice(0, 60),
        content: clean,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'forumPosts', post.id), {
        repliesCount: post.repliesCount + 1,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReplyText('');
      showToast('Válasz elküldve!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `forumPosts/${post.id}/replies/${replyId}`);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'forumPosts', postId));
      if (expandedPostId === postId) setExpandedPostId(null);
      showToast('Bejegyzés törölve.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `forumPosts/${postId}`);
    }
  };

  const formatTime = (ts?: { seconds: number } | null) => {
    if (!ts?.seconds) return 'Most';
    return new Intl.DateTimeFormat('hu-HU', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts.seconds * 1000));
  };

  if (!user) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Karácsonyi közösségi fórum
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Oszd meg kedvenc bejgli, mince pie vagy Bolo Rei receptedet, kérdezz angol kiejtésről, és beszélgess más tanulókkal! A fórum olvasásához és hozzászóláshoz jelentkezz be.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-6 min-h-[46px] inline-flex items-center justify-center rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-6 py-2.5 text-sm font-semibold transition-colors"
        >
          Bejelentkezés a fórumhoz
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Közösségi fórum
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Ünnepi nyelvtanulási tippek, receptek és magyar–angol–portugál karácsonyi élmények.
          </p>
        </div>

        <button
          type="button"
          disabled={!isVerifiedUser}
          onClick={() => setComposerOpen((v) => !v)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
        >
          {composerOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {composerOpen ? 'Bezárás' : 'Új bejegyzés'}
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['all', 'tips', 'recipes', 'english', 'traditions'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === cat
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {cat === 'all' ? 'Összes téma' : FORUM_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* New Post Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Bejegyzés címe
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Pl. Hogyan ejtjük helyesen a Bolo Rei és Mince Pie szavakat?"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kategória
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ForumCategory)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {(Object.keys(FORUM_CATEGORY_LABELS) as ForumCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {FORUM_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Üzenet
            </label>
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Írd le tapasztalatodat, kérdésedet vagy kedvenc ünnepi receptedet..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Közzététel...' : 'Közzététel'}
            </button>
          </div>
        </form>
      )}

      {/* Posts Feed */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-10 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            Még nincsenek bejegyzések ebben a témában.
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Indítsd el te az első karácsonyi beszélgetést a fenti gombbal!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const isExpanded = expandedPostId === post.id;
            const canDelete = post.authorId === user.uid || isCloudAdmin;
            const liked = Boolean(likedIds[post.id]);

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-emerald-800 dark:text-emerald-400">
                        {FORUM_CATEGORY_LABELS[post.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTime(post.createdAt)}</span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {post.title}
                    </h2>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      aria-label="Bejegyzés törlése"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-4">
                  <button
                    type="button"
                    disabled={!isVerifiedUser}
                    onClick={() => handleToggleLike(post)}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                      liked
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-600 dark:text-slate-400 hover:text-rose-700'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{post.likesCount}</span>
                    <span>Tetszik</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="tabular-nums">{post.repliesCount}</span>
                    <span>{isExpanded ? 'Válaszok elrejtése' : 'Válaszok'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    {replies.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Még nincs hozzászólás. Írj elsőként!
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="rounded-xl bg-slate-50 dark:bg-slate-900/60 px-4 py-3"
                          >
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {rep.authorName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{formatTime(rep.createdAt)}</span>
                            </div>
                            <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                              {rep.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {isVerifiedUser && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={1000}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendReply(post);
                            }
                          }}
                          placeholder="Írj választ..."
                          className="flex-1 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendReply(post)}
                          className="min-h-[42px] px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Küldés
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
