import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { walletApi, contactApi } from '../services/api';
import { formatRupiah, formatDate } from '../utils/formatters';
import { copyToClipboard } from '../utils/clipboard';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { BalanceCardSkeleton, TransactionListSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import TopupModal from '../components/TopupModal';
import TransferWizard from '../components/TransferWizard';
import PayModal from '../components/PayModal';
import ReceiveModal from '../components/ReceiveModal';
import PinSetupModal from '../components/PinSetupModal';

import {
  Wallet,
  Plus,
  Send,
  ShoppingBag,
  QrCode,
  Copy,
  Check,
  Eye,
  EyeOff,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  History,
  Users,
  ChevronRight,
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  CreditCard,
  Flame,
} from 'lucide-react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, wallet, refreshBalance } = useAuth();
  const { showToast } = useToast();

  // Modals state
  const [topupOpen, setTopupOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [pinSetupOpen, setPinSetupOpen] = useState(false);
  const [selectedContactForTransfer, setSelectedContactForTransfer] = useState(null);

  // Balance view state
  const [showBalance, setShowBalance] = useState(() => {
    return localStorage.getItem('dompetku_show_balance') !== 'false';
  });
  const [copiedNumber, setCopiedNumber] = useState(false);

  // Data states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [limitData, setLimitData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [summaryDays, setSummaryDays] = useState(7);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [contacts, setContacts] = useState([]);

  const toggleShowBalance = () => {
    const next = !showBalance;
    setShowBalance(next);
    localStorage.setItem('dompetku_show_balance', String(next));
  };

  const copyWalletNumber = async () => {
    if (!wallet?.wallet_number) return;
    try {
      await copyToClipboard(wallet.wallet_number);
      setCopiedNumber(true);
      showToast('Nomor dompet berhasil disalin!');
      setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      showToast('Gagal menyalin nomor dompet', 'error');
    }
  };

  const fetchDashboardData = useCallback(async () => {
    try {
      const [limitRes, summaryRes, txRes, contactsRes] = await Promise.all([
        walletApi.getLimit().catch(() => null),
        walletApi.getSummary(summaryDays).catch(() => null),
        walletApi.getTransactions({ page: 1, limit: 5 }).catch(() => ({ transactions: [] })),
        contactApi.getContacts().catch(() => []),
      ]);

      setLimitData(limitRes);
      setSummaryData(summaryRes);
      setRecentTransactions(txRes?.transactions || []);
      setContacts(contactsRes || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [summaryDays]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshBalance(), fetchDashboardData()]);
  };

  const handleTransactionSuccess = () => {
    refreshBalance();
    fetchDashboardData();
  };

  const handleQuickTransferContact = (contact) => {
    setSelectedContactForTransfer(contact);
    setTransferOpen(true);
  };

  // Time-aware greeting in Indonesian
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  };

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  // Recharts custom tooltip
  const CustomChartTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/95 dark:bg-dark-card/95 backdrop-blur-md p-3.5 rounded-2xl shadow-xl border border-slate-100 dark:border-dark-border text-xs space-y-1.5">
          <p className="font-bold text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-dark-border pb-1">
            Tanggal {label}
          </p>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              Masuk
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
              {formatRupiah(payload[0]?.value || 0)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Keluar
            </span>
            <span className="text-rose-500 font-bold tabular-nums">
              {formatRupiah(payload[1]?.value || 0)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  // Compact Y-axis formatter
  const formatCompactAxis = (val) => {
    if (val === 0) return '0';
    if (val >= 1000000) return `${(val / 1000000).toFixed(val % 1000000 === 0 ? 0 : 1)}jt`;
    if (val >= 1000) return `${Math.round(val / 1000)}rb`;
    return String(val);
  };

  // Prepare chart data format
  const chartData = (summaryData?.daily_breakdown || []).map((item) => {
    const parts = item.date.split('-');
    const shortDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : item.date;
    return {
      date: shortDate,
      Masuk: Number(item.inflow),
      Keluar: Number(item.outflow),
    };
  });

  // Limit progress calculation
  const limitUsed = Number(limitData?.transfer_out_today ?? 0);
  const limitMax = Number(limitData?.daily_limit ?? 2000000);
  const limitRemaining = Number(limitData?.remaining_limit ?? Math.max(0, limitMax - limitUsed));
  const limitPercent = Math.min(100, Math.round((limitUsed / limitMax) * 100));

  const topExpenses = summaryData?.top_expenses || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12 space-y-6">
      {/* 0. Top Greeting & Quick Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
            {todayFormatted}
          </p>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
            {getGreeting()}, {user?.name?.split(' ')[0] || 'Mahasiswa'} 👋
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Dompet Aktif
          </span>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition-colors shadow-sm disabled:opacity-60"
            title="Perbarui Data Dashboard"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Perbarui</span>
          </button>
        </div>
      </div>

      {/* 1. Onboarding / PIN Reminder Banner */}
      {user && !user.has_pin && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-300/80 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-soft">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Amankan Dompet: Atur PIN Transaksi 6-Digit
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                PIN transaksi wajib diatur sebelum Anda dapat melakukan transfer dan pembayaran kantin.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setPinSetupOpen(true)}
            className="shrink-0 self-start sm:self-auto bg-amber-600 hover:bg-amber-700 focus:ring-amber-500"
          >
            Atur PIN Sekarang
          </Button>
        </div>
      )}

      {/* 2. Hero Bento Row: Virtual Wallet Card + Quick Actions & Daily Limit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Virtual Wallet Card (7 cols) */}
        <div className="lg:col-span-7 flex flex-col">
          {loading && !wallet ? (
            <BalanceCardSkeleton />
          ) : (
            <div className="relative flex-1 flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-950 dark:from-dark-card dark:via-teal-950 dark:to-emerald-950 p-6 sm:p-8 text-white shadow-soft-lg border border-teal-500/30 dark:border-teal-800/50">
              {/* Decorative Ambient Glows & Geometric Rings */}
              <div className="absolute -top-16 -right-16 w-64 h-64 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-20 -left-16 w-64 h-64 bg-teal-300/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute top-6 right-24 w-32 h-32 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute -bottom-10 right-10 w-44 h-44 rounded-full border border-white/5 pointer-events-none" />

              {/* Top Row: Brand Pill, Wallet Number & QR */}
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-semibold text-teal-50 border border-white/10">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      Dompet Virtual Mahasiswa
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-[11px] uppercase tracking-wider text-teal-100/75 font-semibold">
                      Nomor DompetKu
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-base sm:text-lg font-mono font-bold tracking-widest">
                        {wallet?.wallet_number || '—'}
                      </span>
                      <button
                        type="button"
                        onClick={copyWalletNumber}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                        title="Salin Nomor Dompet"
                      >
                        {copiedNumber ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReceiveOpen(true)}
                  className="flex flex-col items-center gap-1 p-3 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/10 transition-all hover:scale-105 shadow-sm"
                  title="Lihat Kode QR Saya"
                >
                  <QrCode className="w-6 h-6" />
                  <span className="text-[10px] font-bold tracking-wide">QR Saya</span>
                </button>
              </div>

              {/* Middle Row: Balance Display */}
              <div className="relative z-10 mt-6 sm:mt-8">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm text-teal-100/85 font-medium">
                    Saldo Aktif
                  </span>
                  <button
                    type="button"
                    onClick={toggleShowBalance}
                    className="p-1 rounded-lg text-teal-200/80 hover:text-white hover:bg-white/10 transition-colors"
                    title={showBalance ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}
                  >
                    {showBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="text-3xl sm:text-5xl font-black tracking-tight mt-1 tabular-nums">
                  {showBalance ? (
                    formatRupiah(wallet?.balance || 0)
                  ) : (
                    <span className="tracking-widest">••••••••</span>
                  )}
                </div>
              </div>

              {/* Bottom Card Footer */}
              <div className="relative z-10 mt-6 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-teal-100/85">
                <div className="flex items-center gap-2 min-w-0">
                  <CreditCard className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span className="font-semibold truncate">{user?.name || 'Pengguna DompetKu'}</span>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/10 shrink-0">
                  Kantin Kampus
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Actions 2x2 + Daily Limit (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
          {/* Quick Actions 2x2 Grid */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTopupOpen(true)}
              className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-teal-500 dark:hover:border-teal-500 shadow-soft hover:shadow-soft-lg active:scale-[0.98] transition-all group text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Plus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  Top Up
                </p>
                <p className="text-[11px] text-slate-400 truncate">Isi saldo instan</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedContactForTransfer(null);
                setTransferOpen(true);
              }}
              className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-blue-500 dark:hover:border-blue-500 shadow-soft hover:shadow-soft-lg active:scale-[0.98] transition-all group text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Send className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  Transfer
                </p>
                <p className="text-[11px] text-slate-400 truncate">Kirim ke teman</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPayOpen(true)}
              className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-amber-500 dark:hover:border-amber-500 shadow-soft hover:shadow-soft-lg active:scale-[0.98] transition-all group text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  Bayar
                </p>
                <p className="text-[11px] text-slate-400 truncate">Belanja kantin</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setReceiveOpen(true)}
              className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-emerald-500 dark:hover:border-emerald-500 shadow-soft hover:shadow-soft-lg active:scale-[0.98] transition-all group text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <QrCode className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  Terima
                </p>
                <p className="text-[11px] text-slate-400 truncate">Tampilkan QR</p>
              </div>
            </button>
          </div>

          {/* Daily Transfer Limit Card */}
          <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    limitPercent >= 90
                      ? 'bg-rose-500'
                      : limitPercent >= 70
                      ? 'bg-amber-500'
                      : 'bg-teal-500'
                  }`}
                />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Batas Transfer Harian
                </h4>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                {limitPercent}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  limitPercent >= 90
                    ? 'bg-gradient-to-r from-rose-500 to-red-500'
                    : limitPercent >= 70
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : 'bg-gradient-to-r from-teal-500 to-emerald-400'
                }`}
                style={{ width: `${limitPercent}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-[11px] mt-2.5">
              <span className="text-slate-500 dark:text-slate-400">
                Terpakai:{' '}
                <strong className="text-slate-700 dark:text-slate-200 tabular-nums">
                  {formatRupiah(limitUsed)}
                </strong>
              </span>
              <span className="text-teal-600 dark:text-teal-400 font-bold tabular-nums">
                Sisa: {formatRupiah(limitRemaining)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Middle Bento Row: Cashflow Analytics + Contacts & Top Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Inflow vs Outflow Chart (8 cols) */}
        <div className="lg:col-span-8 p-5 sm:p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Arus Kas Saldo Dompet
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan total uang masuk dan pengeluaran belanja kantin
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setSummaryDays(7)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  summaryDays === 7
                    ? 'bg-white dark:bg-dark-card text-teal-600 dark:text-teal-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                7 Hari
              </button>
              <button
                type="button"
                onClick={() => setSummaryDays(30)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  summaryDays === 30
                    ? 'bg-white dark:bg-dark-card text-teal-600 dark:text-teal-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                30 Hari
              </button>
            </div>
          </div>

          {/* KPI Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                  Total Masuk
                </span>
                <p className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                  {formatRupiah(summaryData?.total_inflow || 0)}
                </p>
              </div>
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-rose-700 dark:text-rose-400">
                  Total Keluar
                </span>
                <p className="text-sm sm:text-base font-black text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums">
                  {formatRupiah(summaryData?.total_outflow || 0)}
                </p>
              </div>
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-teal-700 dark:text-teal-400">
                  Perubahan Bersih
                </span>
                <p className="text-sm sm:text-base font-black text-teal-700 dark:text-teal-300 mt-0.5 tabular-nums">
                  {formatRupiah(summaryData?.net_change || 0)}
                </p>
              </div>
              <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Chart */}
          <div className="h-60 w-full mt-auto">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCompactAxis}
                  />
                  <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(20, 184, 166, 0.06)' }} />
                  <Bar dataKey="Masuk" fill="#14b8a6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="Keluar" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada riwayat aktivitas dalam periode ini
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Contacts & Top Expenses (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* Favorite Contacts Card */}
          <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Kirim Cepat ke Kontak
                </h4>
              </div>
              <button
                type="button"
                onClick={() => navigate('/profil')}
                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Kelola
              </button>
            </div>

            {contacts.length > 0 ? (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleQuickTransferContact(c)}
                    className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all shrink-0 min-w-[68px] group"
                  >
                    <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-400 text-white flex items-center justify-center font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                      {c.alias ? c.alias.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[64px] text-center">
                      {c.alias || 'Teman'}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-3 text-center">
                <p className="text-xs text-slate-400 mb-2.5">
                  Simpan nomor dompet teman agar transfer lebih cepat.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/profil')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                >
                  <span>Tambah Kontak Favorit</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Top Expenses Card */}
          <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-500" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Pengeluaran Terbesar
                </h4>
              </div>
              <span className="text-[11px] text-slate-400 font-medium">{summaryDays} hari</span>
            </div>

            {topExpenses.length > 0 ? (
              <div className="space-y-2.5 flex-1">
                {topExpenses.map((tx, idx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => navigate(`/transaksi/${tx.id}`)}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[11px] font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {tx.description || 'Pengeluaran Saldo'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {formatDate(tx.created_at, false)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-rose-600 dark:text-rose-400 shrink-0 tabular-nums">
                      -{formatRupiah(tx.amount)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center py-4 text-center">
                <p className="text-xs text-slate-400">
                  Belum ada pengeluaran dalam {summaryDays} hari terakhir.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Recent Transactions */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Transaksi Terakhir
            </h4>
          </div>
          <button
            type="button"
            onClick={() => navigate('/riwayat')}
            className="flex items-center gap-1 text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
          >
            <span>Lihat Semua</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <TransactionListSkeleton count={4} />
        ) : recentTransactions.length === 0 ? (
          <EmptyState
            icon={History}
            title="Belum Ada Transaksi"
            description="Lakukan top-up atau pembayaran kantin untuk memulai."
            actionLabel="Top Up Sekarang"
            onAction={() => setTopupOpen(true)}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-dark-border">
            {recentTransactions.map((tx) => {
              const isPositive =
                tx.type === 'TOPUP' || tx.type === 'TRANSFER_IN' || tx.type === 'PAYMENT_IN';
              return (
                <div
                  key={tx.id}
                  onClick={() => navigate(`/transaksi/${tx.id}`)}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-2xl px-2.5 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge type={tx.type} />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                        {tx.description || (isPositive ? 'Penerimaan Saldo' : 'Pengeluaran Saldo')}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDate(tx.created_at, true)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-xs sm:text-sm font-black tabular-nums ${
                          isPositive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isPositive ? '+' : '-'} {formatRupiah(tx.amount)}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                        Saldo: {formatRupiah(tx.balance_after)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-500 transition-colors hidden sm:block" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      <TopupModal
        isOpen={topupOpen}
        onClose={() => setTopupOpen(false)}
        onSuccess={handleTransactionSuccess}
      />
      <TransferWizard
        isOpen={transferOpen}
        onClose={() => {
          setTransferOpen(false);
          setSelectedContactForTransfer(null);
        }}
        onSuccess={handleTransactionSuccess}
        initialContact={selectedContactForTransfer}
      />
      <PayModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        onSuccess={handleTransactionSuccess}
      />
      <ReceiveModal isOpen={receiveOpen} onClose={() => setReceiveOpen(false)} />
      <PinSetupModal
        isOpen={pinSetupOpen}
        onClose={() => setPinSetupOpen(false)}
        onSuccess={fetchDashboardData}
      />
    </div>
  );
}
