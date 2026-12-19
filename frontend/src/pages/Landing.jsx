import React from 'react';
import { APP_VERSION } from '../config/app';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Wallet, ShieldCheck, Zap, ArrowRight, Sun, Moon, Store, Smartphone } from 'lucide-react';
import Button from '../components/Button';

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="max-w-7xl mx-auto w-full px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white shadow-glow-teal">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xl font-black bg-gradient-to-r from-teal-600 to-emerald-600 dark:from-teal-400 dark:to-emerald-400 bg-clip-text text-transparent">
              DompetKu
            </span>
            <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-widest -mt-1">
              Kantin Kampus
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <Link to="/login">
            <Button variant="outline" size="sm">
              Masuk
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="primary" size="sm">
              Daftar
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col justify-center max-w-5xl mx-auto px-6 py-12 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 text-xs font-semibold mb-6 mx-auto">
          <Zap className="w-3.5 h-3.5" />
          <span>E-Wallet Resmi Kantin & Transaksi Mahasiswa Kampus</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.15]">
          Dompet Digital Bebas Ribet, <br className="hidden sm:block" />
          <span className="bg-gradient-to-r from-teal-500 via-emerald-500 to-teal-600 bg-clip-text text-transparent">
            Makan di Kantin Tanpa Antre Tunai
          </span>
        </h1>

        <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Top-up saldo, transfer antar teman sesama mahasiswa dalam hitungan detik, dan bayar pesanan kantin dengan QR aman ber-PIN 6 digit.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mt-8">
          <Link to="/register" className="w-full sm:w-auto">
            <Button variant="primary" size="lg" fullWidth icon={ArrowRight}>
              Buka Dompet Sekarang
            </Button>
          </Link>
          <Link to="/login" className="w-full sm:w-auto">
            <Button variant="outline" size="lg" fullWidth>
              Sudah Punya Akun? Masuk
            </Button>
          </Link>
        </div>

        {/* 3 Key Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 text-left">
          <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-soft">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Bebas Uang Pas & Cepat
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Bayar warung geprek, soto, kopi, atau fotokopi kantin secara instan. Tidak ada lagi pusing mencari kembalian receh.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-soft">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Keamanan PIN 6-Digit & Limit
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Dilindungi verifikasi PIN transaksi, proteksi salah 5x dikunci 15 menit, dan kontrol limit pengeluaran harian Rp2.000.000.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-200/80 dark:border-dark-border shadow-soft">
            <div className="w-12 h-12 rounded-2xl bg-cyan-50 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-4">
              <Store className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Ledger Real-Time & Ekspor CSV
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Riwayat mutasi saldo transparan dengan bukti struk digital dan kemudahan ekspor laporan bulanan ke format spreadsheet.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-dark-border py-6 text-center text-xs text-slate-400">
        <p>DompetKu v{APP_VERSION} &copy; 2026. Aplikasi Dompet Digital Kantin Kampus.</p>
      </footer>
    </div>
  );
}
