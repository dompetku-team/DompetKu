import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, History, User, ShoppingBag } from 'lucide-react';

export default function BottomNav({ onOpenPayModal }) {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-dark-card/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-dark-border px-4 py-2 safe-bottom">
      <div className="flex items-center justify-around max-w-md mx-auto">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all ${
              isActive
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px]">Beranda</span>
        </NavLink>

        {/* Elevated Pay Button */}
        <button
          type="button"
          onClick={onOpenPayModal}
          className="flex flex-col items-center -mt-5 group"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-lg shadow-teal-500/40 group-active:scale-95 transition-transform">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 mt-1">
            Bayar
          </span>
        </button>

        <NavLink
          to="/riwayat"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all ${
              isActive
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`
          }
        >
          <History className="w-5 h-5" />
          <span className="text-[10px]">Riwayat</span>
        </NavLink>

        <NavLink
          to="/profil"
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 py-1 px-3 rounded-xl transition-all ${
              isActive
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`
          }
        >
          <User className="w-5 h-5" />
          <span className="text-[10px]">Profil</span>
        </NavLink>
      </div>
    </nav>
  );
}
