export type ChapterId = 'hungarian' | 'english' | 'portuguese' | 'daily';
export type VocabKind = 'food' | 'tradition' | 'phrase';
export type ImageKey = 'hero' | 'hu_food' | 'hu_tradition' | 'en_food' | 'en_tradition' | 'pt_feast';
export type ForumCategory = 'tips' | 'recipes' | 'english' | 'traditions';
export type ActiveTab = 'dictionary' | 'quiz' | 'pronunciation' | 'forum' | 'leaderboard' | 'stats' | 'admin';

export interface VocabularyItem {
  id: string;
  english: string;
  hungarian: string;
  nativeTerm: string;
  ipa: string;
  chapter: ChapterId;
  kind: VocabKind;
  exampleEn: string;
  exampleHu: string;
  culturalNote: string;
  imageKey: ImageKey;
  isDailyFeatured?: boolean;
  isCustom?: boolean;
  createdBy?: string;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'learner' | 'admin';
  masteredWordIds: string[];
  notificationsEnabled: boolean;
  reminderTime: string;
  monthlyGoalXp: number;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  xp: number;
  streakDays: number;
  wordsMastered: number;
  avgPronunciation: number;
  quizzesCompleted: number;
  favoriteChapter: ChapterId;
  updatedAt?: unknown;
}

export interface DailyStat {
  userId: string;
  dateKey: string;
  xp: number;
  wordsPracticed: number;
  pronunciationChecks: number;
  pronunciationScoreSum: number;
  quizzesCompleted: number;
}

export interface ForumPost {
  id: string;
  authorId: string;
  authorName: string;
  category: ForumCategory;
  title: string;
  content: string;
  likesCount: number;
  repliesCount: number;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ForumReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface PronunciationEvaluation {
  transcript: string;
  score: number;
  wordResults: { word: string; matched: boolean; similarity: number }[];
  feedback: string;
}
