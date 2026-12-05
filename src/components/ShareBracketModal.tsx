import React, { useEffect, useState } from 'react';
import { Check, Copy, Eye, Globe, Lock, Share2, X } from 'lucide-react';
import type { Tournament } from '../types/tournament';

interface ShareBracketModalProps {
  isOpen: boolean;
  tournament: Tournament;
  isSandbox: boolean;
  onClose: () => void;
  onTogglePublic: (nextPublic: boolean) => Promise<void>;
  onPreviewSpectator: () => void;
}

export const ShareBracketModal: React.FC<ShareBracketModalProps> = ({
  isOpen,
  tournament,
  isSandbox,
  onClose,
  onTogglePublic,
  onPreviewSpectator,
}) => {
  const [copied, setCopied] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isPublic = tournament.isPublic ?? true;
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?bracket=${encodeURIComponent(tournament.id)}`
      : `/?bracket=${tournament.id}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback selection
    }
  };

  const handleToggle = async () => {
    setIsUpdating(true);
    try {
      await onTogglePublic(!isPublic);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-bracket-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden text-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 id="share-bracket-title" className="font-display text-lg font-bold text-slate-900">
              Bagikan Link Penonton
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal bagikan link"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Peserta dan penonton dapat memantau jalannya bracket, format pertandingan, jadwal, serta siaran live preview di bawah bracket lewat link tanpa perlu login. Mereka tidak dapat mengedit tim maupun skor.
          </p>

          {isSandbox && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              Anda sedang di Mode Sandbox lokal. Untuk membagikan link yang dapat dibuka dari perangkat lain secara online, masuk terlebih dahulu dengan akun Google Anda. Anda tetap bisa mencoba tampilan penonton lewat tombol pratinjau di bawah.
            </div>
          )}

          {/* Public Access Toggle */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {isPublic ? (
                <Globe className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {isPublic ? 'Akses Link Penonton Aktif' : 'Akses Link Penonton Nonaktif'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isPublic
                    ? 'Siapa pun yang memiliki link ini dapat melihat bracket secara read-only.'
                    : 'Hanya Anda sebagai penyelenggara yang dapat melihat bracket ini.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggle}
              disabled={isUpdating}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isPublic
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {isUpdating ? 'Menyimpan...' : isPublic ? 'Matikan' : 'Aktifkan'}
            </button>
          </div>

          {/* Share URL Box */}
          <div>
            <label htmlFor="share-bracket-url" className="block text-sm font-medium text-slate-800 mb-1.5">
              Tautan Bracket Publik
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-bracket-url"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-700"
              />
              <button
                type="button"
                onClick={handleCopy}
                disabled={!isPublic || isSandbox}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreviewSpectator();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pratinjau Tampilan Penonton</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
