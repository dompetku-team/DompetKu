import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, History, User, Activity, Wallet, ShoppingBag } from 'lucide-react';

export default function Sidebar({ onOpenPayModal }) {
  const navItems = [
    { label: 'Beranda', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Riwayat Transaksi', to: '/riwayat', icon: History },
    { label: 'Profil & Keamanan', to: '/profil', icon: User },
    { label: 'Status Sistem', to: '/status', icon: Activity },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-slate-100 dark:border-dark-border bg-white dark:bg-dark-card p-6 min-h-[calc(100vh-4rem)] shrink-0">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
          Menu Utama
        </p>
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-teal-500 text-white shadow-soft shadow-teal-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-teal-600 dark:hover:text-teal-400'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {onOpenPayModal && (
        <div className="mt-2 p-4 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-950/40 dark:to-emerald-950/40 border border-teal-100 dark:border-teal-900/40">
          <div className="flex items-center gap-2 mb-2 text-teal-800 dark:text-teal-300 font-bold text-sm">
            <ShoppingBag className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Kantin Kampus</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
            Bayar pesanan makanan & minuman langsung tanpa antre tunai.
          </p>
          <button
            type="button"
            onClick={onOpenPayModal}
            className="w-full py-2 px-3 text-xs font-bold text-white bg-gradient-to-r from-teal-500 to-emerald-600 rounded-xl hover:from-teal-600 hover:to-emerald-700 shadow-sm transition-all"
          >
            Bayar Sekarang
          </button>
        </div>
      )}

      <div className="mt-auto pt-6 border-t border-slate-100 dark:border-dark-border text-center">
        <p className="text-[11px] text-slate-400">
          DompetKu &copy; 2026 Kampus Edition
        </p>
      </div>
    </aside>
  );
}
