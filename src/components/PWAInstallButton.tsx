import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        Telepítés appként
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Telepítés iPhone-ra
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 shadow-xl">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                NoelLingo telepítése iOS-re
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                1. Koppints a Safari <strong>Megosztás</strong> gombjára.<br />
                2. Görgess le és válaszd a <strong>Főképernyőhöz adás</strong> opciót.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-emerald-800 text-white text-sm font-semibold"
              >
                Rendben
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-700 text-white px-3.5 py-2 text-xs font-semibold shadow-lg">
      <WifiOff className="w-4 h-4 shrink-0" />
      Offline mód – A gyorsítótárazott szótár továbbra is elérhető.
    </div>
  );
};
