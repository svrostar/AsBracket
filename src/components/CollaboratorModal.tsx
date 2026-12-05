import React, { useEffect, useState } from 'react';
import { AtSign, Trash2, UserPlus, Users, X } from 'lucide-react';
import { lookupUserByUsername } from '../services/tournamentService';
import type { Tournament } from '../types/tournament';
import { normalizeUsername } from '../utils/tournamentValidation';

interface CollaboratorModalProps {
  isOpen: boolean;
  tournament: Tournament;
  isSandbox: boolean;
  currentUid: string;
  onClose: () => void;
  onUpdateCollaborators: (editorUids: string[], editorUsernames: string[]) => Promise<void>;
}

export const CollaboratorModal: React.FC<CollaboratorModalProps> = ({
  isOpen,
  tournament,
  isSandbox,
  currentUid,
  onClose,
  onUpdateCollaborators,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isOwner = tournament.ownerId === currentUid;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isOwner) {
      setError('Hanya pembuat bracket yang dapat mengundang kolaborator.');
      return;
    }

    const clean = normalizeUsername(usernameInput);
    if (!clean) return;

    if (tournament.editorUsernames.includes(clean) || clean === tournament.ownerUsername) {
      setError(`@${clean} sudah memiliki akses edit ke bracket ini.`);
      return;
    }
    if (tournament.editorUids.length >= 10) {
      setError('Maksimal 10 kolaborator per bracket.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSandbox) {
        const nextUids = [...tournament.editorUids, `sandbox_collab_${clean}`];
        const nextNames = [...tournament.editorUsernames, clean];
        await onUpdateCollaborators(nextUids, nextNames);
        setUsernameInput('');
        setSuccess(`@${clean} ditambahkan sebagai kolaborator (simulasi lokal).`);
        return;
      }

      const found = await lookupUserByUsername(clean);
      if (!found) {
        setError(`Username @${clean} tidak ditemukan. Pastikan teman Anda sudah login dan membuat username.`);
        return;
      }
      if (found.uid === tournament.ownerId) {
        setError('Anda adalah pembuat utama bracket ini.');
        return;
      }
      if (tournament.editorUids.includes(found.uid)) {
        setError(`@${found.username} sudah menjadi kolaborator.`);
        return;
      }

      const nextUids = [...tournament.editorUids, found.uid];
      const nextNames = [...tournament.editorUsernames, found.username];
      await onUpdateCollaborators(nextUids, nextNames);
      setUsernameInput('');
      setSuccess(`@${found.username} berhasil diundang untuk ikut mengedit bracket!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengundang kolaborator.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async (idx: number) => {
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      const nextUids = tournament.editorUids.filter((_, i) => i !== idx);
      const nextNames = tournament.editorUsernames.filter((_, i) => i !== idx);
      await onUpdateCollaborators(nextUids, nextNames);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kolaborator.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collab-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden text-slate-900">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 id="collab-modal-title" className="font-display text-lg font-bold text-slate-900">
              Kolaborator Edit Bracket
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal kolaborator"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Ajak penyelenggara atau panitia lain lewat username mereka agar ikut bisa mengedit skor, jadwal, logo, dan nama tim di bracket ini.
          </p>

          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {success}
            </div>
          )}

          {isOwner && (
            <form onSubmit={handleInvite} className="space-y-2">
              <label htmlFor="invite-username" className="block text-sm font-medium text-slate-800">
                Undang Username Panitia
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <AtSign
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="invite-username"
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="username_teman"
                    className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting || !usernameInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSubmitting ? 'Mengundang...' : 'Undang'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500">
              Akses Editor Aktif ({tournament.editorUsernames.length}/10 Kolaborator)
            </h3>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50">
              <div className="px-4 py-2.5 flex items-center justify-between text-sm">
                <span className="font-mono font-medium text-slate-900">
                  @{tournament.ownerUsername || 'pembuat_utama'}
                </span>
                <span className="text-xs text-blue-700 font-medium">Pembuat Utama</span>
              </div>
              {tournament.editorUsernames.length === 0 ? (
                <div className="px-4 py-3 text-xs text-slate-500">
                  Belum ada kolaborator yang diundang.
                </div>
              ) : (
                tournament.editorUsernames.map((uname, idx) => (
                  <div key={uname} className="px-4 py-2.5 flex items-center justify-between text-sm">
                    <span className="font-mono text-slate-800">@{uname}</span>
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => handleRemove(idx)}
                        disabled={isSubmitting}
                        aria-label={`Hapus kolaborator ${uname}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500">Kolaborator</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
