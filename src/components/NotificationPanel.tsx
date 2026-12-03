import React, { useEffect, useState } from 'react';
import { Bell, BellRing, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';

export const NotificationPanel: React.FC = () => {
  const {
    notificationsEnabled,
    reminderTime,
    dailyPhrase,
    updateUserSettings,
    showToast,
  } = useAppData();

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [timeValue, setTimeValue] = useState(reminderTime);

  useEffect(() => {
    setTimeValue(reminderTime);
  }, [reminderTime]);

  const sendPushNotification = async (title: string, body: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('A böngésződ nem támogatja a push értesítéseket.');
      return;
    }

    if (Notification.permission !== 'granted') {
      const res = await Notification.requestPermission();
      setPermission(res);
      if (res !== 'granted') {
        showToast('Az értesítések engedélyezése elutasítva.');
        return;
      }
    }

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: 'noellingo-daily-phrase',
          });
          showToast('Push értesítés elküldve!');
          return;
        }
      }
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
      showToast('Értesítés megjelent!');
    } catch {
      showToast('Értesítés előnézet: ' + body);
    }
  };

  const handleToggle = async () => {
    if (!notificationsEnabled) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const res = await Notification.requestPermission();
        setPermission(res);
        if (res !== 'granted') {
          showToast('Engedélyezd a böngészőben az értesítéseket a napi emlékeztetőhöz!');
          return;
        }
      }
      await updateUserSettings({ notificationsEnabled: true, reminderTime: timeValue });
    } else {
      await updateUserSettings({ notificationsEnabled: false });
    }
  };

  const handleSaveTime = async () => {
    if (!/^[0-2][0-9]:[0-5][0-9]$/.test(timeValue)) return;
    await updateUserSettings({ reminderTime: timeValue });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Bell className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Napi karácsonyi push értesítések
            </h3>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Kapj napi emlékeztetőt a friss ünnepi angol kifejezéssel, hogy megőrizd a sorozatodat.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            notificationsEnabled
              ? 'bg-emerald-800 text-white hover:bg-emerald-900'
              : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {notificationsEnabled ? 'Értesítések bekapcsolva' : 'Értesítések aktiválása'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5" />
            Napi emlékeztető időpontja
          </label>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={timeValue}
              onChange={(e) => setTimeValue(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleSaveTime}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              Időpont mentése
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            {permission === 'granted' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>Böngésző engedély megadva</span>
              </>
            ) : permission === 'denied' ? (
              <>
                <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
                <span>Tiltva a böngésző beállításaiban</span>
              </>
            ) : (
              <span>Engedélyezés szükséges a küldéshez</span>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              sendPushNotification(
                `NoelLingo – Napi kifejezés: ${dailyPhrase.english}`,
                `${dailyPhrase.hungarian} · Gyakorold ki a kiejtését és szerezz +25 XP-t!`
              )
            }
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-700/40 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-4 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <BellRing className="w-4 h-4" />
            Teszt push értesítés küldése
          </button>
        </div>
      </div>
    </div>
  );
};
