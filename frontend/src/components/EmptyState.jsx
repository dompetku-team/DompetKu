import React from 'react';
import Button from './Button';

export default function EmptyState({
  icon: Icon,
  title = 'Belum Ada Data',
  description = 'Tidak ada transaksi atau data yang dapat ditampilkan.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-dark-card rounded-3xl border border-dashed border-slate-200 dark:border-dark-border my-4">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-4 shadow-inner">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">
        {title}
      </h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1 mb-5">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
