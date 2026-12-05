import React, { useState } from 'react';
import { AtSign, CheckCircle2, AlertCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import { checkUsernameAvailability, claimUniqueUsername } from '../services/tournamentService';
import { normalizeUsername } from '../utils/tournamentValidation';

interface UsernameSetupModalProps {
  user: User;
  onClaimed: (username: string) => void;
  onSignOut: () => void;
}

export const UsernameSetupModal: React.FC<UsernameSetupModalProps> = ({
  user,
  onClaimed,
  onSignOut,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [availability, setAvailability] = useState<{
    checked: string;
    available: boolean;
    message?: string;
  } | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = normalizeUsername(rawInput);

  const handleCheck = async () => {
    setError(null);
    setIsChecking(true);
    try {
      const res = await checkUsernameAvailability(rawInput);
      setAvailability({
        checked: res.normalized,
        available: res.valid && res.available,
        message: res.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memeriksa username.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const claimed = await claimUniqueUsername(user, rawInput);
      onClaimed(claimed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan username.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080C17] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-mono text-amber-400 font-semibold mb-1.5">
            Langkah Akun Baru · AsBracket
          </p>
          <h1 className="font-display text-2xl font-bold text-white">
            Buat Username Unik Anda
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
            Username digunakan sebagai identitas Anda saat membuat bracket maupun saat penyelenggara lain mengundang Anda menjadi kolaborator edit. Jika sudah dipakai orang lain, username tidak dapat digunakan.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-500/15 border border-red-500/40 text-sm text-red-200 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="claim-username" className="block text-sm font-medium text-slate-200 mb-1.5">
              Username (3–24 karakter: huruf kecil, angka, _)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <AtSign
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="claim-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  autoComplete="username"
                  value={rawInput}
                  onChange={(e) => {
                    setRawInput(e.target.value);
                    setAvailability(null);
                    setError(null);
                  }}
                  placeholder="misal: panitia_mpl01"
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={handleCheck}
                disabled={isChecking || normalized.length < 3}
                className="px-3.5 py-2.5 text-xs font-semibold bg-slate-800 text-slate-200 border border-slate-700 rounded-lg hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
              >
                {isChecking ? 'Cek...' : 'Cek'}
              </button>
            </div>
            {normalized && (
              <p className="text-xs text-slate-400 mt-1.5 font-mono">
                Pratinjau: @{normalized}
              </p>
            )}
            {availability && availability.checked === normalized && (
              <p
                className={`text-xs mt-1.5 flex items-center gap-1.5 ${
                  availability.available ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {availability.available ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Username @{normalized} tersedia!</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{availability.message}</span>
                  </>
                )}
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2.5 text-xs font-medium text-slate-400 hover:text-white transition-colors whitespace-nowrap"
            >
              Ganti Akun Google
            </button>
            <button
              type="submit"
              disabled={isSaving || normalized.length < 3}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan & Masuk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
