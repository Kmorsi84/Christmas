import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { BUILTIN_VOCABULARY, getDailyPhrase } from '../data/festiveData';
import {
  ChapterId,
  DailyStat,
  PublicProfile,
  UserPrivateProfile,
  VocabularyItem,
} from '../types';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface GuestProgress {
  xp: number;
  streakDays: number;
  masteredWordIds: string[];
  pronunciationChecks: number;
  pronunciationScoreSum: number;
  quizzesCompleted: number;
  dailyStats: Record<string, DailyStat>;
  notificationsEnabled: boolean;
  reminderTime: string;
  monthlyGoalXp: number;
}

const DEFAULT_GUEST: GuestProgress = {
  xp: 0,
  streakDays: 1,
  masteredWordIds: [],
  pronunciationChecks: 0,
  pronunciationScoreSum: 0,
  quizzesCompleted: 0,
  dailyStats: {},
  notificationsEnabled: false,
  reminderTime: '18:00',
  monthlyGoalXp: 1200,
};

const GUEST_STORAGE_KEY = 'noellingo_guest_v1';

function loadGuestProgress(): GuestProgress {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return DEFAULT_GUEST;
    return { ...DEFAULT_GUEST, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_GUEST;
  }
}

interface AppDataContextValue {
  user: User | null;
  authReady: boolean;
  isVerifiedUser: boolean;
  isCloudAdmin: boolean;
  privateProfile: UserPrivateProfile | null;
  publicProfile: PublicProfile | null;
  leaderboard: PublicProfile[];
  dailyStats: DailyStat[];
  vocabulary: VocabularyItem[];
  customVocabulary: VocabularyItem[];
  dailyPhrase: VocabularyItem;
  masteredIds: string[];
  totalXp: number;
  streakDays: number;
  avgPronunciation: number;
  quizzesCompleted: number;
  monthlyGoalXp: number;
  notificationsEnabled: boolean;
  reminderTime: string;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  toggleMasteredWord: (wordId: string) => Promise<void>;
  recordPronunciationResult: (wordId: string, score: number) => Promise<number>;
  recordQuizCompletion: (correctCount: number, totalCount: number, chapter: ChapterId) => Promise<number>;
  updateUserSettings: (patch: {
    displayName?: string;
    notificationsEnabled?: boolean;
    reminderTime?: string;
    monthlyGoalXp?: number;
  }) => Promise<void>;
  saveAdminVocabulary: (item: Omit<VocabularyItem, 'id' | 'isCustom' | 'createdBy'>, existingId?: string) => Promise<void>;
  deleteAdminVocabulary: (wordId: string) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<PublicProfile[]>([]);
  const [cloudDailyStats, setCloudDailyStats] = useState<DailyStat[]>([]);
  const [cloudVocab, setCloudVocab] = useState<VocabularyItem[]>([]);
  const [localAdminVocab, setLocalAdminVocab] = useState<VocabularyItem[]>(() => {
    try {
      const raw = localStorage.getItem('noellingo_local_admin_vocab_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [guest, setGuest] = useState<GuestProgress>(loadGuestProgress);
  const [isListedAdmin, setIsListedAdmin] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest));
    } catch {
      // Ignore storage quota issues
    }
  }, [guest]);

  const isVerifiedUser = Boolean(user && user.emailVerified);
  const isBootstrappedAdmin = Boolean(
    isVerifiedUser && user?.email?.toLowerCase() === 'magyar.orsolya1@gmail.com'
  );
  const isCloudAdmin = isBootstrappedAdmin || isListedAdmin;

  // Ensure user documents exist in Firestore for verified signed-in users
  const ensureUserProfiles = useCallback(async (u: User) => {
    if (!u.emailVerified) return;
    const userRef = doc(db, 'users', u.uid);
    const pubRef = doc(db, 'publicProfiles', u.uid);

    try {
      const snap = await getDoc(userRef);
      const safeName = (u.displayName || u.email?.split('@')[0] || 'Ünnepi Tanuló').slice(0, 60);
      const safeEmail = (u.email || 'user@example.com').slice(0, 200);

      if (!snap.exists()) {
        const localGuest = loadGuestProgress();
        await setDoc(userRef, {
          uid: u.uid,
          email: safeEmail,
          displayName: safeName,
          role: 'learner',
          masteredWordIds: localGuest.masteredWordIds.slice(0, 200),
          notificationsEnabled: localGuest.notificationsEnabled,
          reminderTime: localGuest.reminderTime || '18:00',
          monthlyGoalXp: Math.min(50000, Math.max(100, localGuest.monthlyGoalXp || 1200)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const pubSnap = await getDoc(pubRef);
      if (!pubSnap.exists()) {
        const localGuest = loadGuestProgress();
        const avgPron =
          localGuest.pronunciationChecks > 0
            ? Math.round(localGuest.pronunciationScoreSum / localGuest.pronunciationChecks)
            : 0;
        await setDoc(pubRef, {
          uid: u.uid,
          displayName: safeName,
          xp: Math.max(0, localGuest.xp),
          streakDays: Math.max(1, localGuest.streakDays),
          wordsMastered: localGuest.masteredWordIds.length,
          avgPronunciation: avgPron,
          quizzesCompleted: localGuest.quizzesCompleted,
          favoriteChapter: 'hungarian',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setPrivateProfile(null);
        setPublicProfile(null);
        setCloudDailyStats([]);
        setLeaderboard([]);
        setCloudVocab([]);
        setIsListedAdmin(false);
      } else if (u.emailVerified) {
        try {
          await ensureUserProfiles(u);
        } catch (err) {
          console.error(err);
        }
        try {
          const adminSnap = await getDoc(doc(db, 'admins', u.uid));
          setIsListedAdmin(adminSnap.exists());
        } catch {
          setIsListedAdmin(false);
        }
      }
    });
    return () => unsub();
  }, [ensureUserProfiles]);

  // Firestore real-time subscriptions (only when auth is ready and user is authenticated)
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setPrivateProfile({
            uid: d.uid,
            email: d.email,
            displayName: d.displayName,
            role: d.role,
            masteredWordIds: Array.isArray(d.masteredWordIds) ? d.masteredWordIds : [],
            notificationsEnabled: Boolean(d.notificationsEnabled),
            reminderTime: d.reminderTime || '18:00',
            monthlyGoalXp: Number(d.monthlyGoalXp) || 1200,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
    );

    const unsubPublic = onSnapshot(
      doc(db, 'publicProfiles', user.uid),
      (snap) => {
        if (snap.exists()) {
          setPublicProfile(snap.data() as PublicProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `publicProfiles/${user.uid}`);
      }
    );

    const leaderboardQuery = query(
      collection(db, 'publicProfiles'),
      where('xp', '>=', 0),
      orderBy('xp', 'desc')
    );
    const unsubLeaderboard = onSnapshot(
      leaderboardQuery,
      (snap) => {
        const list: PublicProfile[] = snap.docs.map((docItem) => docItem.data() as PublicProfile);
        setLeaderboard(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
      }
    );

    const statsQuery = query(
      collection(db, 'users', user.uid, 'dailyStats'),
      where('userId', '==', user.uid)
    );
    const unsubStats = onSnapshot(
      statsQuery,
      (snap) => {
        const stats = snap.docs.map((docItem) => docItem.data() as DailyStat);
        stats.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
        setCloudDailyStats(stats);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/dailyStats`);
      }
    );

    const vocabQuery = query(
      collection(db, 'vocabulary'),
      where('chapter', 'in', ['hungarian', 'english', 'portuguese', 'daily'])
    );
    const unsubVocab = onSnapshot(
      vocabQuery,
      (snap) => {
        const items: VocabularyItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            english: data.english,
            hungarian: data.hungarian,
            nativeTerm: data.nativeTerm || '',
            ipa: data.ipa,
            chapter: data.chapter,
            kind: data.kind,
            exampleEn: data.exampleEn,
            exampleHu: data.exampleHu,
            culturalNote: data.culturalNote,
            imageKey: data.imageKey,
            isDailyFeatured: Boolean(data.isDailyFeatured),
            isCustom: true,
            createdBy: data.createdBy,
          };
        });
        setCloudVocab(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vocabulary');
      }
    );

    return () => {
      unsubUser();
      unsubPublic();
      unsubLeaderboard();
      unsubStats();
      unsubVocab();
    };
  }, [authReady, user]);

  // Combined vocabulary: built-in + Firestore custom + local admin drafts
  const customVocabulary = useMemo(() => {
    const map = new Map<string, VocabularyItem>();
    for (const item of localAdminVocab) map.set(item.id, item);
    for (const item of cloudVocab) map.set(item.id, item);
    return Array.from(map.values());
  }, [cloudVocab, localAdminVocab]);

  const vocabulary = useMemo(() => {
    const byId = new Map<string, VocabularyItem>();
    for (const item of BUILTIN_VOCABULARY) byId.set(item.id, item);
    for (const item of customVocabulary) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [customVocabulary]);

  const dailyPhrase = useMemo(() => getDailyPhrase(vocabulary), [vocabulary]);

  const dailyStats = useMemo(() => {
    if (user && isVerifiedUser) {
      return cloudDailyStats;
    }
    return Object.values(guest.dailyStats).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [user, isVerifiedUser, cloudDailyStats, guest.dailyStats]);

  const masteredIds = user && privateProfile ? privateProfile.masteredWordIds : guest.masteredWordIds;
  const totalXp = user && publicProfile ? publicProfile.xp : guest.xp;
  const streakDays = user && publicProfile ? publicProfile.streakDays : guest.streakDays;
  const avgPronunciation =
    user && publicProfile
      ? publicProfile.avgPronunciation
      : guest.pronunciationChecks > 0
      ? Math.round(guest.pronunciationScoreSum / guest.pronunciationChecks)
      : 0;
  const quizzesCompleted = user && publicProfile ? publicProfile.quizzesCompleted : guest.quizzesCompleted;
  const monthlyGoalXp = user && privateProfile ? privateProfile.monthlyGoalXp : guest.monthlyGoalXp;
  const notificationsEnabled =
    user && privateProfile ? privateProfile.notificationsEnabled : guest.notificationsEnabled;
  const reminderTime = user && privateProfile ? privateProfile.reminderTime : guest.reminderTime;

  // Helper to update daily stat + public profile atomically
  const logActivity = useCallback(
    async (delta: {
      xp: number;
      wordsPracticed?: number;
      pronunciationScore?: number;
      quizCompleted?: boolean;
      favoriteChapter?: ChapterId;
      newMasteredCount?: number;
    }) => {
      const todayKey = getTodayDateKey();

      if (!user || !isVerifiedUser) {
        setGuest((prev) => {
          const existingDay = prev.dailyStats[todayKey] || {
            userId: 'guest',
            dateKey: todayKey,
            xp: 0,
            wordsPracticed: 0,
            pronunciationChecks: 0,
            pronunciationScoreSum: 0,
            quizzesCompleted: 0,
          };
          const nextDay: DailyStat = {
            ...existingDay,
            xp: Math.min(10000, existingDay.xp + delta.xp),
            wordsPracticed: Math.min(500, existingDay.wordsPracticed + (delta.wordsPracticed || 0)),
            pronunciationChecks: Math.min(
              500,
              existingDay.pronunciationChecks + (delta.pronunciationScore !== undefined ? 1 : 0)
            ),
            pronunciationScoreSum: Math.min(
              50000,
              existingDay.pronunciationScoreSum + (delta.pronunciationScore || 0)
            ),
            quizzesCompleted: Math.min(200, existingDay.quizzesCompleted + (delta.quizCompleted ? 1 : 0)),
          };
          return {
            ...prev,
            xp: prev.xp + delta.xp,
            pronunciationChecks:
              prev.pronunciationChecks + (delta.pronunciationScore !== undefined ? 1 : 0),
            pronunciationScoreSum: prev.pronunciationScoreSum + (delta.pronunciationScore || 0),
            quizzesCompleted: prev.quizzesCompleted + (delta.quizCompleted ? 1 : 0),
            dailyStats: { ...prev.dailyStats, [todayKey]: nextDay },
          };
        });
        return;
      }

      // Authenticated verified user -> Firestore sync
      const statPath = `users/${user.uid}/dailyStats/${todayKey}`;
      const statRef = doc(db, 'users', user.uid, 'dailyStats', todayKey);
      const pubRef = doc(db, 'publicProfiles', user.uid);

      try {
        const statSnap = await getDoc(statRef);
        if (statSnap.exists()) {
          const cur = statSnap.data();
          await updateDoc(statRef, {
            xp: Math.min(10000, (Number(cur.xp) || 0) + delta.xp),
            wordsPracticed: Math.min(500, (Number(cur.wordsPracticed) || 0) + (delta.wordsPracticed || 0)),
            pronunciationChecks: Math.min(
              500,
              (Number(cur.pronunciationChecks) || 0) + (delta.pronunciationScore !== undefined ? 1 : 0)
            ),
            pronunciationScoreSum: Math.min(
              50000,
              (Number(cur.pronunciationScoreSum) || 0) + (delta.pronunciationScore || 0)
            ),
            quizzesCompleted: Math.min(200, (Number(cur.quizzesCompleted) || 0) + (delta.quizCompleted ? 1 : 0)),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(statRef, {
            userId: user.uid,
            dateKey: todayKey,
            xp: Math.min(10000, delta.xp),
            wordsPracticed: delta.wordsPracticed || 0,
            pronunciationChecks: delta.pronunciationScore !== undefined ? 1 : 0,
            pronunciationScoreSum: delta.pronunciationScore || 0,
            quizzesCompleted: delta.quizCompleted ? 1 : 0,
            updatedAt: serverTimestamp(),
          });
        }

        // Compute streak from dailyStats
        const activeDates = new Set(cloudDailyStats.map((s) => s.dateKey));
        activeDates.add(todayKey);
        let computedStreak = 0;
        const cursor = new Date();
        for (let i = 0; i < 365; i++) {
          const y = cursor.getFullYear();
          const m = String(cursor.getMonth() + 1).padStart(2, '0');
          const d = String(cursor.getDate()).padStart(2, '0');
          if (activeDates.has(`${y}-${m}-${d}`)) {
            computedStreak++;
            cursor.setDate(cursor.getDate() - 1);
          } else {
            break;
          }
        }

        const totalChecks =
          cloudDailyStats.reduce((sum, s) => sum + s.pronunciationChecks, 0) +
          (delta.pronunciationScore !== undefined ? 1 : 0);
        const totalScoreSum =
          cloudDailyStats.reduce((sum, s) => sum + s.pronunciationScoreSum, 0) +
          (delta.pronunciationScore || 0);
        const computedAvg = totalChecks > 0 ? Math.min(100, Math.round(totalScoreSum / totalChecks)) : 0;

        const curXp = publicProfile?.xp ?? 0;
        const curQuizzes = publicProfile?.quizzesCompleted ?? 0;
        const curMastered =
          delta.newMasteredCount !== undefined
            ? delta.newMasteredCount
            : privateProfile?.masteredWordIds.length ?? 0;

        await updateDoc(pubRef, {
          xp: Math.min(500000, curXp + delta.xp),
          streakDays: Math.max(1, computedStreak),
          wordsMastered: Math.min(500, curMastered),
          avgPronunciation: computedAvg,
          quizzesCompleted: Math.min(10000, curQuizzes + (delta.quizCompleted ? 1 : 0)),
          favoriteChapter: delta.favoriteChapter || publicProfile?.favoriteChapter || 'hungarian',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, statPath);
      }
    },
    [user, isVerifiedUser, cloudDailyStats, publicProfile, privateProfile]
  );

  const toggleMasteredWord = useCallback(
    async (wordId: string) => {
      const safeId = wordId.slice(0, 128);
      const isCurrently = masteredIds.includes(safeId);
      const nextList = isCurrently
        ? masteredIds.filter((id) => id !== safeId)
        : [...masteredIds, safeId].slice(0, 200);

      if (!user || !isVerifiedUser) {
        setGuest((prev) => ({
          ...prev,
          masteredWordIds: nextList,
        }));
        if (!isCurrently) {
          await logActivity({ xp: 10, wordsPracticed: 1, newMasteredCount: nextList.length });
          showToast('+10 XP – Kifejezés megtanulva!');
        }
        return;
      }

      try {
        await updateDoc(doc(db, 'users', user.uid), {
          masteredWordIds: nextList,
          updatedAt: serverTimestamp(),
        });
        await logActivity({
          xp: isCurrently ? 0 : 10,
          wordsPracticed: isCurrently ? 0 : 1,
          newMasteredCount: nextList.length,
        });
        if (!isCurrently) {
          showToast('+10 XP – Kifejezés elmentve a megtanultak közé!');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [masteredIds, user, isVerifiedUser, logActivity, showToast]
  );

  const recordPronunciationResult = useCallback(
    async (_wordId: string, score: number) => {
      const boundedScore = Math.min(100, Math.max(0, Math.round(score)));
      const earnedXp = boundedScore >= 85 ? 25 : boundedScore >= 65 ? 15 : 8;
      await logActivity({
        xp: earnedXp,
        wordsPracticed: 1,
        pronunciationScore: boundedScore,
      });
      showToast(`+${earnedXp} XP – Kiejtés rögzítve (${boundedScore}%)`);
      return earnedXp;
    },
    [logActivity, showToast]
  );

  const recordQuizCompletion = useCallback(
    async (correctCount: number, totalCount: number, chapter: ChapterId) => {
      const ratio = totalCount > 0 ? correctCount / totalCount : 0;
      const earnedXp = Math.round(correctCount * 15 + (ratio >= 0.8 ? 25 : 0));
      await logActivity({
        xp: earnedXp,
        wordsPracticed: totalCount,
        quizCompleted: true,
        favoriteChapter: chapter,
      });
      showToast(`+${earnedXp} XP – Kvíz teljesítve (${correctCount}/${totalCount})!`);
      return earnedXp;
    },
    [logActivity, showToast]
  );

  const updateUserSettings = useCallback(
    async (patch: {
      displayName?: string;
      notificationsEnabled?: boolean;
      reminderTime?: string;
      monthlyGoalXp?: number;
    }) => {
      if (!user || !isVerifiedUser) {
        setGuest((prev) => ({
          ...prev,
          notificationsEnabled: patch.notificationsEnabled ?? prev.notificationsEnabled,
          reminderTime: patch.reminderTime ?? prev.reminderTime,
          monthlyGoalXp: patch.monthlyGoalXp ?? prev.monthlyGoalXp,
        }));
        showToast('Beállítások mentve ezen az eszközön.');
        return;
      }

      try {
        const userPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.displayName !== undefined) {
          const clean = patch.displayName.trim().slice(0, 60);
          if (clean.length >= 1) {
            userPatch.displayName = clean;
            await updateDoc(doc(db, 'publicProfiles', user.uid), {
              displayName: clean,
              updatedAt: serverTimestamp(),
            });
          }
        }
        if (patch.notificationsEnabled !== undefined) {
          userPatch.notificationsEnabled = patch.notificationsEnabled;
        }
        if (patch.reminderTime !== undefined && /^[0-2][0-9]:[0-5][0-9]$/.test(patch.reminderTime)) {
          userPatch.reminderTime = patch.reminderTime;
        }
        if (patch.monthlyGoalXp !== undefined) {
          userPatch.monthlyGoalXp = Math.min(50000, Math.max(100, Math.round(patch.monthlyGoalXp)));
        }

        await updateDoc(doc(db, 'users', user.uid), userPatch);
        showToast('Profil és értesítési beállítások szinkronizálva.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, isVerifiedUser, showToast]
  );

  const saveAdminVocabulary = useCallback(
    async (item: Omit<VocabularyItem, 'id' | 'isCustom' | 'createdBy'>, existingId?: string) => {
      const cleanId =
        existingId && /^[a-zA-Z0-9_-]+$/.test(existingId)
          ? existingId
          : `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const sanitized = {
        english: item.english.trim().slice(0, 120),
        hungarian: item.hungarian.trim().slice(0, 120),
        nativeTerm: item.nativeTerm.trim().slice(0, 120),
        ipa: (item.ipa.trim() || '/ˈkrɪs.məs/').slice(0, 120),
        chapter: item.chapter,
        kind: item.kind,
        exampleEn: item.exampleEn.trim().slice(0, 280),
        exampleHu: item.exampleHu.trim().slice(0, 280),
        culturalNote: item.culturalNote.trim().slice(0, 600),
        imageKey: item.imageKey,
        isDailyFeatured: Boolean(item.isDailyFeatured),
      };

      if (user && isCloudAdmin) {
        const ref = doc(db, 'vocabulary', cleanId);
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...sanitized,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...sanitized,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          showToast('Szótárbejegyzés elmentve a felhőbe!');
          return;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `vocabulary/${cleanId}`);
        }
      }

      // Fallback local admin storage when unlocked with code before signing in with owner account
      setLocalAdminVocab((prev) => {
        const nextEntry: VocabularyItem = {
          id: cleanId,
          ...sanitized,
          isCustom: true,
        };
        const updated = [nextEntry, ...prev.filter((p) => p.id !== cleanId)];
        try {
          localStorage.setItem('noellingo_local_admin_vocab_v1', JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      showToast('Szótárbejegyzés helyben mentve (felhőszinkronhoz lépj be az admin fiókkal).');
    },
    [user, isCloudAdmin, showToast]
  );

  const deleteAdminVocabulary = useCallback(
    async (wordId: string) => {
      if (user && isCloudAdmin && cloudVocab.some((c) => c.id === wordId)) {
        try {
          await deleteDoc(doc(db, 'vocabulary', wordId));
          showToast('Bejegyzés törölve a felhőből.');
          return;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `vocabulary/${wordId}`);
        }
      }
      setLocalAdminVocab((prev) => {
        const updated = prev.filter((p) => p.id !== wordId);
        try {
          localStorage.setItem('noellingo_local_admin_vocab_v1', JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      showToast('Helyi bejegyzés eltávolítva.');
    },
    [user, isCloudAdmin, cloudVocab, showToast]
  );

  // Auth handlers
  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfiles(cred.user);
    showToast(`Üdv újra, ${cred.user.displayName || 'Tanuló'}!`);
  }, [ensureUserProfiles, showToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await ensureUserProfiles(cred.user);
        showToast('Sikeres bejelentkezés!');
      } else {
        showToast('Kérlek, erősítsd meg az e-mail címedet a szinkronizáláshoz!');
      }
    },
    [ensureUserProfiles, showToast]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 60) });
      }
      await sendEmailVerification(cred.user);
      showToast('Fiók létrehozva! Ellenőrizd az e-mail fiókodat a megerősítő linkért.');
    },
    [showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('Megerősítő e-mail újraküldve.');
  }, [showToast]);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setUser(refreshed ? ({ ...refreshed } as User) : null);
    if (refreshed?.emailVerified) {
      await ensureUserProfiles(refreshed);
      showToast('E-mail cím sikeresen megerősítve! Profil szinkronizálva.');
      return true;
    }
    return false;
  }, [ensureUserProfiles, showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('Sikeresen kijelentkeztél.');
  }, [showToast]);

  const value: AppDataContextValue = {
    user,
    authReady,
    isVerifiedUser,
    isCloudAdmin,
    privateProfile,
    publicProfile,
    leaderboard,
    dailyStats,
    vocabulary,
    customVocabulary,
    dailyPhrase,
    masteredIds,
    totalXp,
    streakDays,
    avgPronunciation,
    quizzesCompleted,
    monthlyGoalXp,
    notificationsEnabled,
    reminderTime,
    toastMessage,
    showToast,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
    toggleMasteredWord,
    recordPronunciationResult,
    recordQuizCompletion,
    updateUserSettings,
    saveAdminVocabulary,
    deleteAdminVocabulary,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
