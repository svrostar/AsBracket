import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Shuffle, X } from 'lucide-react';
import type { ArenaStyle, MatchFormat } from '../types/tournament';
import { nextPowerOfTwo } from '../utils/bracketEngine';
import { compressLogoFile } from '../utils/logoHelper';
import { isSafeLogoUrl } from '../utils/tournamentValidation';
import { ARENA_STYLES } from './EsportsArenaBackdrop';
import { LogoAvatar } from './LogoAvatar';

interface CreateBracketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    category: string;
    matchFormat: MatchFormat;
    arenaStyle: ArenaStyle;
    fillSystem: 'bye' | 'playin';
    eventDate?: string;
    logoUrl?: string;
    teamLogos?: Record<string, string>;
    teamNames: string[];
  }) => Promise<void>;
}

const CATEGORIES = [
  'Esports (MLBB)',
  'Esports (Valorant / FPS)',
  'Esports (PUBG / Free Fire)',
  'Sepak Bola',
  'Futsal',
  'Basket',
  'Badminton',
  'Lainnya',
];
const TEAM_PRESETS = [4, 8, 16, 32];
const FORMAT_OPTIONS: { value: MatchFormat; label: string }[] = [
  { value: 'BO1', label: 'BO1 (1x Main)' },
  { value: 'BO2', label: 'BO2 (2x Main)' },
  { value: 'BO3', label: 'BO3 (Best of 3)' },
  { value: 'BO5', label: 'BO5 (Best of 5)' },
  { value: 'BO7', label: 'BO7 (Best of 7)' },
];

export const CreateBracketModal: React.FC<CreateBracketModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Esports (MLBB)');
  const [matchFormat, setMatchFormat] = useState<MatchFormat>('BO3');
  const [arenaStyle, setArenaStyle] = useState<ArenaStyle>('mpl');
  const [fillSystem, setFillSystem] = useState<'bye' | 'playin'>('bye');
  const [eventDate, setEventDate] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [teamCount, setTeamCount] = useState(8);
  const [teamNames, setTeamNames] = useState<string[]>(() =>
    Array.from({ length: 8 }, (_, i) => `Tim ${i + 1}`)
  );
  const [teamLogos, setTeamLogos] = useState<Record<string, string>>({});
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const bracketMeta = useMemo(() => {
    const bracketSize = nextPowerOfTwo(teamCount);
    const totalRounds = Math.log2(bracketSize);
    const byeCount = bracketSize - teamCount;
    return { bracketSize, totalRounds, byeCount };
  }, [teamCount]);

  if (!isOpen) return null;

  const updateTeamCount = (nextCount: number) => {
    const clamped = Math.max(2, Math.min(32, Math.floor(nextCount || 2)));
    setTeamCount(clamped);
    setTeamNames((prev) => {
      const next: string[] = [];
      for (let i = 0; i < clamped; i++) {
        next.push(prev[i] !== undefined ? prev[i] : `Tim ${i + 1}`);
      }
      return next;
    });
  };

  const handleTournamentLogoUpload = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressLogoFile(file, 128);
      setLogoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo turnamen.');
    }
  };

  const handleTeamLogoUpload = async (idx: number, file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressLogoFile(file, 88);
      setTeamLogos((prev) => ({ ...prev, [String(idx)]: compressed }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo tim.');
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Nama bracket wajib diisi (minimal 2 karakter).');
      return;
    }
    if (logoUrl.trim() && !isSafeLogoUrl(logoUrl.trim())) {
      setError('URL logo turnamen harus diawali https:// atau gambar unggahan yang valid.');
      return;
    }

    setBulkText(teamNames.join('\n'));
    setStep(2);
  };

  const handleShuffleTeams = () => {
    const zipped = teamNames.map((t, idx) => ({ name: t, logo: teamLogos[String(idx)] }));
    for (let i = zipped.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [zipped[i], zipped[j]] = [zipped[j], zipped[i]];
    }
    const nextNames = zipped.map((z) => z.name);
    const nextLogos: Record<string, string> = {};
    zipped.forEach((z, idx) => {
      if (z.logo) nextLogos[String(idx)] = z.logo;
    });
    setTeamNames(nextNames);
    setTeamLogos(nextLogos);
    setBulkText(nextNames.join('\n'));
  };

  const applyBulkText = (text: string) => {
    setBulkText(text);
    const lines = text.split('\n').map((l) => l.trim());
    setTeamNames((prev) =>
      prev.map((existing, idx) => (lines[idx] && lines[idx].length > 0 ? lines[idx].slice(0, 80) : existing))
    );
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const normalizedTeams = teamNames.slice(0, teamCount).map((t, i) => {
        const clean = t.trim().slice(0, 80);
        return clean.length > 0 ? clean : `Tim ${i + 1}`;
      });
      const boundedLogos: Record<string, string> = {};
      for (let i = 0; i < normalizedTeams.length; i++) {
        const logo = teamLogos[String(i)];
        if (logo && isSafeLogoUrl(logo)) {
          boundedLogos[String(i)] = logo;
        }
      }

      await onSubmit({
        name: name.trim(),
        category,
        matchFormat,
        arenaStyle,
        fillSystem,
        ...(eventDate.trim() ? { eventDate: eventDate.trim() } : {}),
        ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
        ...(Object.keys(boundedLogos).length > 0 ? { teamLogos: boundedLogos } : {}),
        teamNames: normalizedTeams,
      });

      setStep(1);
      setName('');
      setLogoUrl('');
      setEventDate('');
      setTeamLogos({});
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bracket.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bracket-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-blue-600 font-medium">
              Langkah {step} dari 2 · AsBracket
            </p>
            <h2 id="create-bracket-title" className="font-display text-lg font-bold text-slate-900">
              {step === 1
                ? 'Pengaturan Bracket, Format & Aura Arena'
                : `Daftar Nama & Logo Tim (${teamCount} Tim)`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal buat bracket"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {step === 1 ? (
            <form id="wizard-step-1" onSubmit={handleNextStep} className="space-y-5">
              {/* Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="tournament-name"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Nama Turnamen / Bracket
                  </label>
                  <input
                    id="tournament-name"
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: MPL Komunitas Cup Season 4"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tournament-category"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Cabang / Game
                  </label>
                  <select
                    id="tournament-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Logo Bracket + Match Format + Event Schedule */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tournament-format"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Format Pertandingan (BO)
                  </label>
                  <select
                    id="tournament-format"
                    value={matchFormat}
                    onChange={(e) => setMatchFormat(e.target.value as MatchFormat)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="tournament-date"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Tanggal & Jam Mulai (Opsional)
                  </label>
                  <input
                    id="tournament-date"
                    type="datetime-local"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Bracket Logo Upload / URL */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="block text-sm font-semibold text-slate-900">
                  Logo Bracket / Turnamen (Opsional)
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <LogoAvatar src={logoUrl} name={name || 'AsBracket'} size="lg" variant="tournament" />
                  <div className="flex-1 min-w-[180px]">
                    <input
                      aria-label="URL logo turnamen"
                      type="url"
                      value={logoUrl.startsWith('data:') ? '' : logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Tempel URL gambar https://... atau unggah"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap">
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unggah Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handleTournamentLogoUpload(e.target.files?.[0])}
                    />
                  </label>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="text-xs text-red-600 hover:underline whitespace-nowrap"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              {/* Aura Theme Selector */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-800">
                  Aura Visual Bracket
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(Object.keys(ARENA_STYLES) as ArenaStyle[]).map((key) => {
                    const styleInfo = ARENA_STYLES[key];
                    const selected = arenaStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setArenaStyle(key)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: styleInfo.accentHex }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {styleInfo.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">{styleInfo.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fill System (BYE vs L vs L) */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-800">
                  Sistem Pengisian Tim Ganjil / Kurang
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFillSystem('bye')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      fillSystem === 'bye'
                        ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 mb-0.5">Sistem BYE Otomatis</p>
                    <p className="text-[11px] text-slate-500">Unggulan teratas lolos otomatis ke ronde berikutnya.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFillSystem('playin')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      fillSystem === 'playin'
                        ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 mb-0.5">Sistem L vs L (Tanpa BYE)</p>
                    <p className="text-[11px] text-slate-500">Semua tim bertanding langsung di ronde pertama tanpa ada yang santai.</p>
                  </button>
                </div>
              </div>

              {/* Team Count Selector (2 to 32) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="team-count-input"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Jumlah Tim (2–32 Tim)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {TEAM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateTeamCount(preset)}
                        className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md border transition-colors whitespace-nowrap ${
                          teamCount === preset
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <input
                    aria-label="Slider jumlah tim"
                    type="range"
                    min={2}
                    max={32}
                    value={teamCount}
                    onChange={(e) => updateTeamCount(Number(e.target.value))}
                    className="flex-1 accent-blue-600"
                  />
                  <input
                    id="team-count-input"
                    type="number"
                    min={2}
                    max={32}
                    value={teamCount}
                    onChange={(e) => updateTeamCount(Number(e.target.value))}
                    className="w-20 px-3 py-1.5 text-sm font-mono tabular-nums text-center bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>

                <p className="text-xs text-slate-600 font-mono tabular-nums">
                  Struktur Otomatis: {bracketMeta.bracketSize} Slot · {bracketMeta.totalRounds} Ronde ·{' '}
                  {bracketMeta.byeCount > 0 ? `${bracketMeta.byeCount} BYE Otomatis` : 'Tanpa BYE'}
                </p>
              </div>
            </form>
          ) : (
            <form id="wizard-step-2" onSubmit={handleFinalSubmit} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  Isi nama dan unggah logo masing-masing tim. Anda juga dapat mengubahnya kapan saja setelah bracket dibuat.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkMode((v) => !v)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    {bulkMode ? 'Mode Input Satuan' : 'Tempel Daftar Sekaligus'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffleTeams}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Acak Urutan</span>
                  </button>
                </div>
              </div>

              {bulkMode ? (
                <div>
                  <label htmlFor="bulk-teams" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Daftar Tim (Satu nama per baris, maksimal {teamCount} tim)
                  </label>
                  <textarea
                    id="bulk-teams"
                    rows={10}
                    value={bulkText}
                    onChange={(e) => applyBulkText(e.target.value)}
                    className="w-full p-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {teamNames.slice(0, teamCount).map((teamName, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 bg-slate-50">
                      <span className="w-6 text-xs font-mono tabular-nums text-slate-500 text-right shrink-0">
                        #{idx + 1}
                      </span>
                      <LogoAvatar
                        src={teamLogos[String(idx)]}
                        name={teamName || `Tim ${idx + 1}`}
                        size="sm"
                      />
                      <input
                        aria-label={`Nama tim ${idx + 1}`}
                        type="text"
                        maxLength={80}
                        value={teamName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTeamNames((prev) => prev.map((item, i) => (i === idx ? val : item)));
                        }}
                        placeholder={`Tim ${idx + 1}`}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <label
                        aria-label={`Unggah logo tim ${idx + 1}`}
                        title="Unggah logo tim"
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-white rounded-md cursor-pointer shrink-0"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => void handleTeamLogoUpload(idx, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="submit"
                form="wizard-step-1"
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
              >
                <span>Lanjut ke Daftar Tim</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Kembali</span>
              </button>
              <button
                type="submit"
                form="wizard-step-2"
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {isSaving ? 'Membuat Bracket...' : 'Buat Bracket Sekarang'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
