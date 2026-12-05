import React, { useMemo, useState } from 'react';
import { CalendarClock, ImagePlus, Minus, Plus, RotateCcw, Trophy, X } from 'lucide-react';
import type { BracketMatch, MatchFormat } from '../types/tournament';
import { compressLogoFile } from '../utils/logoHelper';
import { LogoAvatar } from './LogoAvatar';

interface MatchEditModalProps {
  match: BracketMatch | null;
  roundLabel: string;
  defaultFormat: MatchFormat;
  teamLogos?: Record<string, string>;
  onClose: () => void;
  onSave: (payload: {
    matchId: string;
    scoreA: number | null;
    scoreB: number | null;
    scheduledAt?: string;
    matchFormat?: MatchFormat;
    renameTeamA?: { seedIndex: number; newName: string };
    renameTeamB?: { seedIndex: number; newName: string };
    logoTeamA?: { seedIndex: number; logoUrl: string };
    logoTeamB?: { seedIndex: number; logoUrl: string };
  }) => Promise<void>;
}

const FORMAT_CHOICES: MatchFormat[] = ['BO1', 'BO2', 'BO3', 'BO5', 'BO7'];

export const MatchEditModal: React.FC<MatchEditModalProps> = ({
  match,
  roundLabel,
  defaultFormat,
  teamLogos,
  onClose,
  onSave,
}) => {
  const [scoreA, setScoreA] = useState<string>(() =>
    match?.scoreA !== null && match?.scoreA !== undefined ? String(match.scoreA) : ''
  );
  const [scoreB, setScoreB] = useState<string>(() =>
    match?.scoreB !== null && match?.scoreB !== undefined ? String(match.scoreB) : ''
  );
  const [nameA, setNameA] = useState<string>(() => match?.teamA?.name ?? '');
  const [nameB, setNameB] = useState<string>(() => match?.teamB?.name ?? '');
  const [logoA, setLogoA] = useState<string>(() =>
    match?.teamA?.seedIndex !== null && match?.teamA?.seedIndex !== undefined && teamLogos
      ? teamLogos[String(match.teamA.seedIndex)] || ''
      : ''
  );
  const [logoB, setLogoB] = useState<string>(() =>
    match?.teamB?.seedIndex !== null && match?.teamB?.seedIndex !== undefined && teamLogos
      ? teamLogos[String(match.teamB.seedIndex)] || ''
      : ''
  );
  const [scheduledAt, setScheduledAt] = useState<string>(() => match?.scheduledAt ?? '');
  const [matchFormatOverride, setMatchFormatOverride] = useState<string>(
    () => match?.matchFormat ?? ''
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const hasTwoPlayableTeams = Boolean(
    match?.teamA && match?.teamB && !match.teamA.isBye && !match.teamB.isBye
  );

  const parsedA = scoreA.trim() === '' ? null : Math.max(0, Math.floor(Number(scoreA)));
  const parsedB = scoreB.trim() === '' ? null : Math.max(0, Math.floor(Number(scoreB)));

  const projectedWinner = useMemo(() => {
    if (!hasTwoPlayableTeams || parsedA === null || parsedB === null) return null;
    if (Number.isNaN(parsedA) || Number.isNaN(parsedB)) return null;
    if (parsedA === parsedB) return 'TIE';
    return parsedA > parsedB ? nameA.trim() || match?.teamA?.name : nameB.trim() || match?.teamB?.name;
  }, [hasTwoPlayableTeams, parsedA, parsedB, nameA, nameB, match]);

  if (!match) return null;

  const stepScore = (which: 'A' | 'B', delta: number) => {
    if (which === 'A') {
      const current = scoreA.trim() === '' ? 0 : Math.max(0, Number(scoreA) || 0);
      setScoreA(String(Math.max(0, current + delta)));
    } else {
      const current = scoreB.trim() === '' ? 0 : Math.max(0, Number(scoreB) || 0);
      setScoreB(String(Math.max(0, current + delta)));
    }
  };

  const handleUploadLogo = async (which: 'A' | 'B', file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressLogoFile(file, 88);
      if (which === 'A') setLogoA(compressed);
      else setLogoB(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo tim.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (match.teamA && !match.teamA.isBye && nameA.trim().length === 0) {
      setError('Nama Tim A tidak boleh kosong.');
      return;
    }
    if (match.teamB && !match.teamB.isBye && nameB.trim().length === 0) {
      setError('Nama Tim B tidak boleh kosong.');
      return;
    }
    if (
      hasTwoPlayableTeams &&
      ((scoreA.trim() !== '' && scoreB.trim() === '') ||
        (scoreA.trim() === '' && scoreB.trim() !== ''))
    ) {
      setError('Isi skor kedua tim atau kosongkan keduanya untuk reset.');
      return;
    }
    if (parsedA !== null && parsedB !== null && parsedA === parsedB) {
      setError('Sistem gugur tidak boleh berakhir seri. Tentukan skor pemenang.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        matchId: match.id,
        scoreA: hasTwoPlayableTeams ? parsedA : null,
        scoreB: hasTwoPlayableTeams ? parsedB : null,
        scheduledAt: scheduledAt.trim() || undefined,
        matchFormat: (matchFormatOverride as MatchFormat) || undefined,
        ...(match.teamA &&
        !match.teamA.isBye &&
        match.teamA.seedIndex !== null &&
        nameA.trim() !== match.teamA.name
          ? { renameTeamA: { seedIndex: match.teamA.seedIndex, newName: nameA.trim() } }
          : {}),
        ...(match.teamB &&
        !match.teamB.isBye &&
        match.teamB.seedIndex !== null &&
        nameB.trim() !== match.teamB.name
          ? { renameTeamB: { seedIndex: match.teamB.seedIndex, newName: nameB.trim() } }
          : {}),
        ...(match.teamA && !match.teamA.isBye && match.teamA.seedIndex !== null
          ? { logoTeamA: { seedIndex: match.teamA.seedIndex, logoUrl: logoA.trim() } }
          : {}),
        ...(match.teamB && !match.teamB.isBye && match.teamB.seedIndex !== null
          ? { logoTeamB: { seedIndex: match.teamB.seedIndex, logoUrl: logoB.trim() } }
          : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pertandingan.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-edit-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-blue-600 font-medium">
              {roundLabel} · {match.id.toUpperCase()}
            </p>
            <h2 id="match-edit-title" className="font-display text-lg font-bold text-slate-900">
              Edit Skor, Jadwal & Tim
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit pertandingan"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Schedule & Series Format */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label
                htmlFor="match-schedule"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5"
              >
                <CalendarClock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Tanggal & Jam Main</span>
              </label>
              <input
                id="match-schedule"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="match-bo-override"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Format Laga Ini
              </label>
              <select
                id="match-bo-override"
                value={matchFormatOverride}
                onChange={(e) => setMatchFormatOverride(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="">Ikuti Default ({defaultFormat})</option>
                {FORMAT_CHOICES.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Team A Row */}
          {match.teamA && !match.teamA.isBye && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="edit-team-a-name" className="text-xs font-semibold text-slate-600">
                  Tim A (Seed #{match.teamA.seedIndex !== null ? match.teamA.seedIndex + 1 : '—'})
                </label>
                <label className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Logo Tim A</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handleUploadLogo('A', e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 items-center">
                <LogoAvatar src={logoA} name={nameA || 'Tim A'} size="sm" />
                <input
                  id="edit-team-a-name"
                  type="text"
                  maxLength={80}
                  value={nameA}
                  onChange={(e) => setNameA(e.target.value)}
                  className="flex-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {hasTwoPlayableTeams && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => stepScore('A', -1)}
                      aria-label="Kurangi skor Tim A"
                      className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      aria-label="Skor Tim A"
                      type="number"
                      min={0}
                      max={999}
                      value={scoreA}
                      onChange={(e) => setScoreA(e.target.value)}
                      placeholder="0"
                      className="w-16 px-2 py-2 text-center font-mono text-sm font-bold tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => stepScore('A', 1)}
                      aria-label="Tambah skor Tim A"
                      className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Team B Row */}
          {match.teamB && !match.teamB.isBye && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="edit-team-b-name" className="text-xs font-semibold text-slate-600">
                  Tim B (Seed #{match.teamB.seedIndex !== null ? match.teamB.seedIndex + 1 : '—'})
                </label>
                <label className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Logo Tim B</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handleUploadLogo('B', e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 items-center">
                <LogoAvatar src={logoB} name={nameB || 'Tim B'} size="sm" />
                <input
                  id="edit-team-b-name"
                  type="text"
                  maxLength={80}
                  value={nameB}
                  onChange={(e) => setNameB(e.target.value)}
                  className="flex-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {hasTwoPlayableTeams && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => stepScore('B', -1)}
                      aria-label="Kurangi skor Tim B"
                      className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      aria-label="Skor Tim B"
                      type="number"
                      min={0}
                      max={999}
                      value={scoreB}
                      onChange={(e) => setScoreB(e.target.value)}
                      placeholder="0"
                      className="w-16 px-2 py-2 text-center font-mono text-sm font-bold tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => stepScore('B', 1)}
                      aria-label="Tambah skor Tim B"
                      className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-700"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {hasTwoPlayableTeams && projectedWinner && (
            <div
              className={`p-3.5 rounded-lg border text-sm flex items-center gap-2.5 ${
                projectedWinner === 'TIE'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>
                {projectedWinner === 'TIE'
                  ? 'Skor seri — sistem gugur membutuhkan satu pemenang.'
                  : `Pemenang melaju (animasi kuning): ${projectedWinner}`}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {hasTwoPlayableTeams ? (
              <button
                type="button"
                onClick={() => {
                  setScoreA('');
                  setScoreB('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kosongkan Skor</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
