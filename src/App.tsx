import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  HelpCircle,
  Mic,
  MessageSquare,
  Trophy,
  BarChart3,
  Sun,
  Moon,
  Bell,
  Shield,
  LogOut,
  User as UserIcon,
  MailCheck,
  X,
} from 'lucide-react';
import { AppDataProvider, getTodayDateKey, useAppData } from './context/AppDataContext';
import { DictionarySection } from './components/DictionarySection';
import { QuizSection } from './components/QuizSection';
import { PronunciationStudio } from './components/PronunciationStudio';
import { ForumSection } from './components/ForumSection';
import { LeaderboardSection } from './components/LeaderboardSection';
import { MonthlyStatsSection } from './components/MonthlyStatsSection';
import { NotificationPanel } from './components/NotificationPanel';
import { AdminSection } from './components/AdminSection';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ActiveTab, ChapterId } from './types';

function NoelLingoShell() {
  const {
    user,
    isVerifiedUser,
    privateProfile,
    dailyPhrase,
    notificationsEnabled,
    reminderTime,
    toastMessage,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dictionary');
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [quizInitialChapter, setQuizInitialChapter] = useState<ChapterId | 'all'>('all');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('noellingo_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('noellingo_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Lightweight local daily reminder scheduler while the app is open
  useEffect(() => {
    if (!notificationsEnabled || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const checkReminder = async () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = getTodayDateKey();
      const lastSent = localStorage.getItem('noellingo_last_notified_date');
      if (hhmm === reminderTime && lastSent !== todayKey) {
        localStorage.setItem('noellingo_last_notified_date', todayKey);
        const title = `NoelLingo – Napi kifejezés: ${dailyPhrase.english}`;
        const body = `${dailyPhrase.hungarian} · Gyakorold ki ma és tartsd életben a sorozatodat!`;
        try {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.ready;
            await reg.showNotification(title, { body, icon: '/pwa-192x192.png' });
            return;
          }
        } catch {
          // fallback below
        }
        new Notification(title, { body, icon: '/pwa-192x192.png' });
      }
    };

    const interval = window.setInterval(checkReminder, 45000);
    return () => window.clearInterval(interval);
  }, [notificationsEnabled, reminderTime, dailyPhrase]);

  const primaryNav: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dictionary', label: 'Szótár', icon: BookOpen },
    { id: 'quiz', label: 'Kvíz', icon: HelpCircle },
    { id: 'pronunciation', label: 'Kiejtés', icon: Mic },
    { id: 'forum', label: 'Fórum', icon: MessageSquare },
    { id: 'leaderboard', label: 'Ranglista', icon: Trophy },
  ];

  const handlePracticeWord = (wordId: string) => {
    setSelectedWordId(wordId);
    setActiveTab('pronunciation');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartChapterQuiz = (chapter: ChapterId) => {
    setQuizInitialChapter(chapter);
    setActiveTab('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayName = privateProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Profilom';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1215] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-[54px] md:h-16 bg-white/90 dark:bg-[#0B1215]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dictionary')}
            className="font-display text-xl font-semibold tracking-tight text-emerald-900 dark:text-emerald-400 whitespace-nowrap shrink-0"
          >
            NoelLingo
          </button>

          {/* Zone 2: 5 clean single-line navigation links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Fő navigáció">
            {primaryNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-emerald-900 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-emerald-800 dark:bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="relative shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 max-w-[160px]"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[40px] inline-flex items-center justify-center rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Bejelentkezés
              </button>
            )}

            {profileMenuOpen && user && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] shadow-lg p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('stats');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <BarChart3 className="w-4 h-4" />
                  Havi statisztika
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifDrawerOpen(true);
                    setProfileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Bell className="w-4 h-4" />
                  Értesítések beállítása
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('admin');
                    setProfileMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Shield className="w-4 h-4" />
                  Admin felület
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setProfileMenuOpen(false);
                    await logout();
                  }}
                  className="w-full min-h-[42px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  Kijelentkezés
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12 space-y-6">
        {/* Email Verification Notice (if registered via email and not yet verified) */}
        {user && !isVerifiedUser && (
          <div className="rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
              <MailCheck className="w-5 h-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
              <span>
                A felhőszinkronizáláshoz és fórumozáshoz erősítsd meg az e-mail címedet ({user.email}) a kiküldött linken!
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={resendVerificationEmail}
                className="min-h-[38px] px-3 rounded-xl border border-amber-400 dark:border-amber-700 text-xs font-semibold text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/40 whitespace-nowrap"
              >
                Link újraküldése
              </button>
              <button
                type="button"
                onClick={refreshAuthUser}
                className="min-h-[38px] px-3 rounded-xl bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 whitespace-nowrap"
              >
                Megerősítettem
              </button>
            </div>
          </div>
        )}

        {/* Workspace Secondary Utility Toolbar (keeps top bar clean per 3-zone contract) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'stats'
                  ? 'bg-emerald-800 text-white dark:bg-emerald-700'
                  : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Havi statisztika
            </button>

            <button
              type="button"
              onClick={() => setNotifDrawerOpen((v) => !v)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                notifDrawerOpen
                  ? 'bg-emerald-800 text-white dark:bg-emerald-700'
                  : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {notificationsEnabled ? `Értesítés (${reminderTime})` : 'Napi értesítés'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'admin'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-[#111C21] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </button>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Váltás világos módra' : 'Váltás sötét módra'}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Világos mód' : 'Sötét mód'}
            </button>
          </div>
        </div>

        {/* Expandable Notification Settings Panel */}
        {notifDrawerOpen && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifDrawerOpen(false)}
              aria-label="Értesítési panel bezárása"
              className="absolute top-3 right-3 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
            <NotificationPanel />
          </div>
        )}

        {/* Active View Routing */}
        {activeTab === 'dictionary' && (
          <DictionarySection
            onPracticePronunciation={handlePracticeWord}
            onStartChapterQuiz={handleStartChapterQuiz}
          />
        )}
        {activeTab === 'quiz' && <QuizSection initialChapter={quizInitialChapter} />}
        {activeTab === 'pronunciation' && (
          <PronunciationStudio
            selectedWordId={selectedWordId}
            onSelectWord={setSelectedWordId}
          />
        )}
        {activeTab === 'forum' && <ForumSection onOpenAuth={() => setAuthModalOpen(true)} />}
        {activeTab === 'leaderboard' && (
          <LeaderboardSection onOpenAuth={() => setAuthModalOpen(true)} />
        )}
        {activeTab === 'stats' && <MonthlyStatsSection />}
        {activeTab === 'admin' && <AdminSection />}
      </main>

      {/* Quiet Editorial Footer (Desktop) */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800/80 py-6 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <span>NoelLingo · Karácsonyi angol szótanuló és kulturális szótár</span>
          <span>Magyar · Angol · Portugál ünnepi hagyományok</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Navigation, <= 15% mobile sticky height) */}
      <nav
        aria-label="Mobil navigáció"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0B1215]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-3 text-xs font-semibold shadow-xl"
        >
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <NoelLingoShell />
    </AppDataProvider>
  );
}
