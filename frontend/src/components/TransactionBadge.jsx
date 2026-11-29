import React from 'react';
import { ArrowDownLeft, ArrowUpRight, PlusCircle } from 'lucide-react';

export default function TransactionBadge({ type }) {
  if (type === 'TOPUP') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <PlusCircle className="w-3.5 h-3.5" />
        Top-up
      </span>
    );
  }

  if (type === 'TRANSFER_IN') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
        <ArrowDownLeft className="w-3.5 h-3.5" />
        Transfer Masuk
      </span>
    );
  }

  if (type === 'TRANSFER_OUT') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <ArrowUpRight className="w-3.5 h-3.5" />
        Transfer Keluar
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">
      {type}
    </span>
  );
}
