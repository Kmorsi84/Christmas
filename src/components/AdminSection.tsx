import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { CHAPTER_META, IMAGE_MAP } from '../data/festiveData';
import { ChapterId, ImageKey, VocabKind, VocabularyItem } from '../types';
import { FestiveImage } from './FestiveImage';

const EMPTY_FORM: Omit<VocabularyItem, 'id' | 'isCustom' | 'createdBy'> = {
  english: '',
  hungarian: '',
  nativeTerm: '',
  ipa: '',
  chapter: 'hungarian',
  kind: 'food',
  exampleEn: '',
  exampleHu: '',
  culturalNote: '',
  imageKey: 'hu_food',
  isDailyFeatured: false,
};

export const AdminSection: React.FC = () => {
  const {
    vocabulary,
    customVocabulary,
    isCloudAdmin,
    saveAdminVocabulary,
    deleteAdminVocabulary,
    showToast,
  } = useAppData();

  const [unlocked, setUnlocked] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setAuthError(null);
    try {
      const resp = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput }),
      });
      const data = await resp.json();
      if (resp.ok && data.valid) {
        setUnlocked(true);
        setCodeInput('');
        showToast('Admin felület sikeresen feloldva!');
      } else {
        setAuthError('Hibás belépési kód. Próbáld újra!');
      }
    } catch {
      setAuthError('Nem sikerült ellenőrizni a kódot a szerveren.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAdminVocabulary(form, editingId || undefined);
      setForm(EMPTY_FORM);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (item: VocabularyItem) => {
    setEditingId(item.id);
    setForm({
      english: item.english,
      hungarian: item.hungarian,
      nativeTerm: item.nativeTerm,
      ipa: item.ipa,
      chapter: item.chapter,
      kind: item.kind,
      exampleEn: item.exampleEn,
      exampleHu: item.exampleHu,
      culturalNote: item.culturalNote,
      imageKey: item.imageKey,
      isDailyFeatured: Boolean(item.isDailyFeatured),
    });
  };

  if (!unlocked) {
    return (
      <section className="max-w-md mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 sm:p-8">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center">
          <KeyRound className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Admin tartalomkezelő
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Add meg az adminisztrátori belépési kódot az ünnepi szótárfejezetek és a napi kiemelt kifejezések kezeléséhez.
        </p>

        <form onSubmit={handleVerifyCode} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Belépési kód
            </label>
            <div className="relative">
              <input
                type={showCode ? 'text' : 'password'}
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Admin belépési kód..."
                className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-3.5 pr-11 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label={showCode ? 'Kód elrejtése' : 'Kód mutatása'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {authError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={verifying}
            className="w-full min-h-[46px] rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {verifying ? 'Ellenőrzés...' : 'Admin felület feloldása'}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Admin mód aktív</span>
            <span aria-hidden="true">·</span>
            <span>{isCloudAdmin ? 'Felhő szinkron aktív' : 'Helyi mentés (felhőhöz admin Google belépés szükséges)'}</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Tartalomkezelő központ
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setUnlocked(false)}
          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 self-start sm:self-auto"
        >
          <Lock className="w-3.5 h-3.5" />
          Zárolás
        </button>
      </div>

      {/* Overview Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-4">
          <div className="text-xs text-slate-500">Összes szótárelem</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {vocabulary.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-4">
          <div className="text-xs text-slate-500">Admin által felvett</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-400">
            {customVocabulary.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-4">
          <div className="text-xs text-slate-500">Kulturális fejezetek</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            4
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-4">
          <div className="text-xs text-slate-500">Adatbázis státusz</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isCloudAdmin ? 'Firestore írási jog' : 'Helyi mód'}
          </div>
        </div>
      </div>

      {/* Add / Edit Vocabulary Form */}
      <form
        onSubmit={handleSubmitEntry}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {editingId ? 'Bejegyzés szerkesztése' : 'Új karácsonyi kifejezés vagy szokás hozzáadása'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Mégse
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Angol kifejezés *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.english}
              onChange={(e) => setForm({ ...form, english: e.target.value })}
              placeholder="Pl. Gingerbread house"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Magyar jelentés *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.hungarian}
              onChange={(e) => setForm({ ...form, hungarian: e.target.value })}
              placeholder="Pl. Mézeskalács házikó"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Eredeti név / kategória (opcionális)
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.nativeTerm}
              onChange={(e) => setForm({ ...form, nativeTerm: e.target.value })}
              placeholder="Pl. Mézeskalács vagy Filhós"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Fonetikus átírás (IPA) *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.ipa}
              onChange={(e) => setForm({ ...form, ipa: e.target.value })}
              placeholder="Pl. /ˈdʒɪn.dʒə.bred haʊs/"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 font-mono text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Szótárfejezet
            </label>
            <select
              value={form.chapter}
              onChange={(e) => setForm({ ...form, chapter: e.target.value as ChapterId })}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(CHAPTER_META) as ChapterId[]).map((ch) => (
                <option key={ch} value={ch}>
                  {CHAPTER_META[ch].title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Típus
            </label>
            <select
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value as VocabKind })}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="food">Ünnepi étel</option>
              <option value="tradition">Szokás / hagyomány</option>
              <option value="phrase">Angol kifejezés / idióma</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Angol példamondat *
            </label>
            <input
              type="text"
              required
              maxLength={280}
              value={form.exampleEn}
              onChange={(e) => setForm({ ...form, exampleEn: e.target.value })}
              placeholder="We built a decorated gingerbread house together."
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Magyar fordítás *
            </label>
            <input
              type="text"
              required
              maxLength={280}
              value={form.exampleHu}
              onChange={(e) => setForm({ ...form, exampleHu: e.target.value })}
              placeholder="Közösen építettünk egy feldíszített mézeskalács házikót."
              className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Kulturális háttér / érdekesség *
          </label>
          <textarea
            required
            rows={2}
            maxLength={600}
            value={form.culturalNote}
            onChange={(e) => setForm({ ...form, culturalNote: e.target.value })}
            placeholder="Rövid érdekesség az ételről vagy karácsonyi szokásról..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Visual Photo Selector */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Kapcsolódó realisztikus fotó kiválasztása
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {(Object.keys(IMAGE_MAP) as ImageKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setForm({ ...form, imageKey: key })}
                className={`rounded-xl overflow-hidden border-2 transition-all ${
                  form.imageKey === key
                    ? 'border-emerald-700 dark:border-emerald-400 ring-2 ring-emerald-700/20'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <FestiveImage imageKey={key} aspectClass="aspect-[4/3]" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.isDailyFeatured)}
              onChange={(e) => setForm({ ...form, isDailyFeatured: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-800"
            />
            <span>Kiemelés a főoldalon „Napi ünnepi kifejezésként”</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white px-5 text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Mentés...' : editingId ? 'Módosítások mentése' : 'Hozzáadás a szótárhoz'}
          </button>
        </div>
      </form>

      {/* Custom Entries Management List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C21] p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Admin által kezelt bejegyzések ({customVocabulary.length})
        </h2>

        {customVocabulary.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Még nem adtál hozzá saját kifejezést. A fenti űrlappal bármikor bővítheted a magyar, angol, portugál vagy napi fejezeteket.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {customVocabulary.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{CHAPTER_META[item.chapter].shortTitle}</span>
                    {item.isDailyFeatured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Napi kiemelt
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.english} — {item.hungarian}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(item)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Szerkesztés
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAdminVocabulary(item.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 px-3 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Törlés
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
