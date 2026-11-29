import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import { Home, AlertTriangle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-3xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-6 shadow-inner">
        <AlertTriangle className="w-8 h-8" />
      </div>
      <h1 className="text-4xl font-black text-slate-900 dark:text-white">
        404
      </h1>
      <h2 className="text-lg font-bold text-slate-700 dark:text-slate-200 mt-2">
        Halaman Tidak Ditemukan
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1 mb-6">
        Halaman yang Anda tuju mungkin telah dipindahkan atau tautan yang Anda masukkan tidak valid.
      </p>
      <Link to="/dashboard">
        <Button variant="primary" icon={Home}>
          Kembali ke Beranda
        </Button>
      </Link>
    </div>
  );
}
