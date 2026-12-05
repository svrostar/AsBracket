import React from 'react';
import { ArrowRight, CalendarClock, MonitorPlay, ShieldCheck, Trophy, Users } from 'lucide-react';

interface LandingViewProps {
  onGoogleSignIn: () => void;
  onEnterSandbox: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/tournament_arena_hero_1796440542448.jpg';

export const LandingView: React.FC<LandingViewProps> = ({
  onGoogleSignIn,
  onEnterSandbox,
  isSigningIn,
  authError,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AsBracket
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a href="#fitur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fitur Utama
            </a>
            <a href="#sistem-gugur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Format & Jadwal
            </a>
            <a href="#kolaborasi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Kolaborasi Tim
            </a>
            <a href="#alur-kerja" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Alur Kerja
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              {isSigningIn ? 'Menghubungkan...' : 'Masuk Google'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Split-screen Hero */}
        <section className="max-w-7xl mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center py-2">
              <p className="text-sm font-medium text-blue-600 mb-3">
                AsBracket · 2 hingga 32 Tim · Live Screen Preview · Format BO1–BO7
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] text-balance mb-5">
                Kelola Bracket Turnamen dengan Aura Esports & Siaran Langsung
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                Buat bagan sistem gugur otomatis untuk 2–32 tim lengkap dengan logo tim, jadwal pertandingan, format BO, berbagi layar live di bawah bracket, serta kolaborasi multi-username via akun Google.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
                >
                  <span>{isSigningIn ? 'Memproses Login...' : 'Masuk dengan Google'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onEnterSandbox}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 whitespace-nowrap shrink-0"
                >
                  <span>Coba Mode Sandbox</span>
                </button>
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Pembuat bracket otomatis menjadi pengelola utama dan dapat mengundang username penyelenggara lain untuk ikut mengedit.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Panggung arena turnamen kejuaraan dengan trofi di bawah sorotan lampu"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="text-xs font-mono text-amber-300 mb-1">
                    Arena Utama · Arena Neon · Arena Crimson · Live Broadcast
                  </p>
                  <p className="text-sm font-medium text-white">
                    Penonton memantau progres kuning-merah dan siaran live tanpa perlu login.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Feature Strip directly below hero */}
          <div
            id="fitur"
            className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            <div id="sistem-gugur" className="bg-white border border-slate-200 rounded-xl p-5">
              <CalendarClock className="w-5 h-5 text-blue-600 mb-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                Format BO & Jadwal Tanding
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tampilkan seri BO1 hingga BO7 di atas bracket serta tanggal dan jam pertandingan di setiap bagan laga.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <MonitorPlay className="w-5 h-5 text-blue-600 mb-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                Berbagi Layar Live
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pembuat bracket dapat membagikan layar pertandingan dan langsung menampilkan pratinjau live di bawah bracket.
              </p>
            </div>

            <div id="kolaborasi" className="bg-white border border-slate-200 rounded-xl p-5">
              <Users className="w-5 h-5 text-blue-600 mb-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                Username Unik & Kolaborasi
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Login Google lalu buat username unik. Undang username panitia lain untuk bersama mengelola satu bracket.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <ShieldCheck className="w-5 h-5 text-blue-600 mb-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                Logo, Tema Arena & Anti-Lag
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Unggah logo tim dan turnamen, pilih tema arena yang elegan, dan aktifkan Mode Anti-Lag untuk perangkat ringan.
              </p>
            </div>
          </div>
        </section>

        {/* 3-Step Workflow Section */}
        <section id="alur-kerja" className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
                Alur Turnamen AsBracket
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Tanpa password terpisah per bracket—cukup masuk akun Google dan mulai mengelola turnamen Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600 mb-2">01. Identitas Unik</p>
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  Login Google & Klaim Username
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Setelah login pertama dengan Google, pilih username unik agar mudah diundang dan berkolaborasi dengan panitia lain.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600 mb-2">02. Siapkan Bagan</p>
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  Logo, Jadwal, Format & Aura
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Atur 2–32 tim, unggah logo turnamen dan tim, pilih BO1–BO7, serta tema aura siaran sebelum laga dimulai.
                </p>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 bg-slate-50">
                <p className="text-xs font-mono font-semibold text-blue-600 mb-2">03. Siaran & Progresi</p>
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  Update Skor & Preview Live
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pemenang otomatis disorot animasi kuning dan tim kalah animasi merah, lengkap dengan live preview layar di bawah bracket.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>AsBracket · Sistem Bracket Turnamen 2–32 Tim</span>
          </span>
          <span>Live Screen Preview & Multi-User Collaboration</span>
        </div>
      </footer>
    </div>
  );
};
