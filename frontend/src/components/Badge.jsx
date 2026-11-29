import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, ShoppingBag } from 'lucide-react';

export default function Badge({ type, showIcon = true, size = 'md' }) {
  const configs = {
    TOPUP: {
      label: 'Top Up',
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
      icon: Plus,
    },
    TRANSFER_IN: {
      label: 'Transfer Masuk',
      color: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60',
      icon: ArrowDownLeft,
    },
    TRANSFER_OUT: {
      label: 'Transfer Keluar',
      color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
      icon: ArrowUpRight,
    },
    PAYMENT: {
      label: 'Pembayaran Kantin',
      color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
      icon: ShoppingBag,
    },
    PAYMENT_IN: {
      label: 'Penerimaan Kantin',
      color: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/60',
      icon: ShoppingBag,
    },
  };

  const current = configs[type] || {
    label: type || 'Transaksi',
    color: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    icon: Plus,
  };

  const Icon = current.icon;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full border ${current.color} ${sizeClasses}`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{current.label}</span>
    </span>
  );
}
