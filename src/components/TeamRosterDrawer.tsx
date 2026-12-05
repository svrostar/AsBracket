import React, { useState } from 'react';
import { ImagePlus, Save, Trash2, X } from 'lucide-react';
import { compressLogoFile } from '../utils/logoHelper';
import { LogoAvatar } from './LogoAvatar';

interface TeamRosterDrawerProps {
  isOpen: boolean;
  teams: string[];
  teamLogos?: Record<string, string>;
  onClose: () => void;
  onSaveTeams: (updatedTeams: string[], updatedLogos: Record<string, string>) => Promise<void>;
}

export const TeamRosterDrawer: React.FC<TeamRosterDrawerProps> = ({
  isOpen,
  teams,
  teamLogos,
  onClose,
  onSaveTeams,
}) => {
  const [drafts, setDrafts] = useState<string[]>(() => [...teams]);
  const [logoDrafts, setLogoDrafts] = useState<Record<string, string>>(() => ({
    ...(teamLogos || {}),
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUpload = async (idx: number, file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressLogoFile(file, 88);
      setLogoDrafts((prev) => ({ ...prev, [String(idx)]: compressed }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo tim.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = drafts.map((d) => d.trim().slice(0, 80));
    if (cleaned.some((c) => c.length === 0)) {
      setError('Semua nama tim wajib diisi.');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveTeams(cleaned, logoDrafts);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan daftar tim.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roster-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75"
    >
      <div className="bg-white border-l border-slate-200 w-full max-w-lg h-full flex flex-col text-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="roster-drawer-title" className="font-display text-lg font-bold text-slate-900">
              Kelola Nama & Logo Tim ({teams.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perubahan nama dan logo otomatis sinkron ke seluruh ronde bracket.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel daftar tim"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-6 overflow-y-auto flex-1 space-y-3">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {drafts.map((teamName, idx) => {
              const currentLogo = logoDrafts[String(idx)] || '';
              return (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2.5"
                >
                  <span className="w-7 text-xs font-mono tabular-nums text-slate-500 text-right shrink-0">
                    #{idx + 1}
                  </span>
                  <LogoAvatar src={currentLogo} name={teamName} size="sm" />
                  <input
                    aria-label={`Edit nama tim ${idx + 1}`}
                    type="text"
                    maxLength={80}
                    value={teamName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDrafts((prev) => prev.map((item, i) => (i === idx ? val : item)));
                    }}
                    className="flex-1 min-w-0 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <label
                    aria-label={`Unggah logo tim ${idx + 1}`}
                    title="Unggah logo tim"
                    className="p-2 text-slate-600 hover:text-blue-600 hover:bg-white border border-slate-200 rounded-lg cursor-pointer shrink-0"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handleUpload(idx, e.target.files?.[0])}
                    />
                  </label>
                  {currentLogo && (
                    <button
                      type="button"
                      onClick={() =>
                        setLogoDrafts((prev) => {
                          const next = { ...prev };
                          delete next[String(idx)];
                          return next;
                        })
                      }
                      aria-label={`Hapus logo tim ${idx + 1}`}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-white rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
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
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Semua Tim'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
