import React, { useState, useEffect } from 'react';
import { healthApi } from '../services/api';
import { formatDate } from '../utils/formatters';
import Button from '../components/Button';
import { Skeleton } from '../components/Skeleton';
import { Activity, Database, Server, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';

export default function Status() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);
  const [countdown, setCountdown] = useState(10);

  const checkHealth = async () => {
    setLoading(true);
    try {
      const data = await healthApi.getHealth();
      setHealth(data);
    } catch (err) {
      setHealth(err.response?.data || { status: 'error', database: 'disconnected' });
    } finally {
      setLoading(false);
      setLastChecked(new Date());
      setCountdown(10);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  // 10s auto refresh countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          checkHealth();
          return 10;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const isHealthy = health?.status === 'ok';
  const isDbConnected = health?.database === 'connected';

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <span>Status Sistem & Database</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Laporan ketersediaan backend dan database (bukti screenshot laporan)
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={checkHealth}
          isLoading={loading}
          icon={RefreshCw}
        >
          Periksa Ulang ({countdown}s)
        </Button>
      </div>

      {/* Main Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Backend App Status */}
        <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isHealthy
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
            }`}
          >
            <Server className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Aplikasi Backend
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              Express REST API
            </h3>
            <div className="flex items-center gap-1.5 mt-2">
              {isHealthy ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    Operasional (OK)
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-rose-500" />
                  <span className="text-xs font-bold text-rose-500">
                    Gangguan Sistem
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Database Status */}
        <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isDbConnected
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
            }`}
          >
            <Database className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Database
            </p>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              MySQL 8 Database
            </h3>
            <div className="flex items-center gap-1.5 mt-2">
              {isDbConnected ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    Terhubung (Connected)
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-rose-500" />
                  <span className="text-xs font-bold text-rose-500">
                    Terputus (Disconnected)
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Raw JSON Details Card */}
      <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft space-y-3">
        <div className="flex justify-between items-center text-xs text-slate-500">
          <span>Respon HTTP <strong>GET /health</strong>:</span>
          <span>Pemeriksaan Terakhir: {lastChecked ? formatDate(lastChecked, true) : '—'}</span>
        </div>

        <pre className="p-4 rounded-2xl bg-slate-900 text-teal-400 font-mono text-xs overflow-x-auto shadow-inner">
          {JSON.stringify(health || {}, null, 2)}
        </pre>
      </div>
    </div>
  );
}
