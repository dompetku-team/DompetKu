import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { walletApi, contactApi } from '../services/api';
import { formatRupiah, formatDate, maskWalletNumber } from '../utils/formatters';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Skeleton, BalanceCardSkeleton, TransactionListSkeleton } from '../components/Skeleton';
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
  ArrowRight,
  TrendingUp,
  TrendingDown,
  History,
  Users,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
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

  const copyWalletNumber = () => {
    if (!wallet?.wallet_number) return;
    navigator.clipboard.writeText(wallet.wallet_number);
    setCopiedNumber(true);
    showToast('Nomor dompet berhasil disalin!');
    setTimeout(() => setCopiedNumber(false), 2000);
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
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [summaryDays]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleTransactionSuccess = () => {
    refreshBalance();
    fetchDashboardData();
  };

  const handleQuickTransferContact = (contact) => {
    setSelectedContactForTransfer(contact);
    setTransferOpen(true);
  };

  // Recharts custom tooltip
  const CustomChartTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-dark-card p-3 rounded-2xl shadow-xl border border-slate-100 dark:border-dark-border text-xs">
          <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">{label}</p>
          <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
            Masuk: {formatRupiah(payload[0]?.value || 0)}
          </p>
          <p className="text-rose-500 font-semibold">
            Keluar: {formatRupiah(payload[1]?.value || 0)}
          </p>
        </div>
      );
    }
    return null;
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
  const limitUsed = Number(limitData?.transfer_out_today || 0);
  const limitMax = Number(limitData?.daily_limit || 2000000);
  const limitPercent = Math.min(100, Math.round((limitUsed / limitMax) * 100));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* 1. Onboarding / PIN Reminder Banner */}
      {user && !user.has_pin && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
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

      {/* 2. Balance Card (Hero E-Wallet Card) */}
      {loading && !wallet ? (
        <BalanceCardSkeleton />
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-tr from-teal-800 via-teal-700 to-emerald-600 dark:from-dark-card dark:via-teal-950 dark:to-emerald-950 p-6 sm:p-8 text-white shadow-soft-lg border border-teal-600/30 dark:border-teal-900/40">
          {/* Background Ambient Glows */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-teal-400/20 rounded-full blur-3xl pointer-events-none" />

          {/* Top Row: User & Wallet Info */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-semibold text-teal-100">
                <Sparkles className="w-3 h-3 text-amber-300" />
                Dompet Virtual Mahasiswa
              </span>
              <p className="text-xs text-teal-100/80 mt-2 font-medium">Nomor DompetKu</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-base sm:text-lg font-mono font-bold tracking-wider">
                  {wallet?.wallet_number || '—'}
                </span>
                <button
                  type="button"
                  onClick={copyWalletNumber}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Salin Nomor Dompet"
                >
                  {copiedNumber ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceiveOpen(true)}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white transition-all hover:scale-105 shadow-sm"
              title="Lihat Kode QR Saya"
            >
              <QrCode className="w-6 h-6" />
            </button>
          </div>

          {/* Middle Row: Balance Display */}
          <div className="relative z-10 mt-6 sm:mt-8">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm text-teal-100/80 font-medium">Saldo Aktif</span>
              <button
                type="button"
                onClick={toggleShowBalance}
                className="text-teal-200/80 hover:text-white transition-colors"
                title={showBalance ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}
              >
                {showBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="text-3xl sm:text-5xl font-black tracking-tight mt-1">
              {showBalance ? (
                formatRupiah(wallet?.balance || 0)
              ) : (
                <span className="tracking-widest">••••••••</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Quick Action Buttons (Setara GoPay/DANA) */}
      <div className="grid grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setTopupOpen(true)}
          className="flex flex-col items-center p-3 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-teal-500 shadow-soft hover:shadow-soft-lg active:scale-95 transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shadow-inner">
            <Plus className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Top Up</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedContactForTransfer(null);
            setTransferOpen(true);
          }}
          className="flex flex-col items-center p-3 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-teal-500 shadow-soft hover:shadow-soft-lg active:scale-95 transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shadow-inner">
            <Send className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Transfer</span>
        </button>

        <button
          type="button"
          onClick={() => setPayOpen(true)}
          className="flex flex-col items-center p-3 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-teal-500 shadow-soft hover:shadow-soft-lg active:scale-95 transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shadow-inner">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Bayar</span>
        </button>

        <button
          type="button"
          onClick={() => setReceiveOpen(true)}
          className="flex flex-col items-center p-3 sm:p-4 rounded-2xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border hover:border-teal-500 shadow-soft hover:shadow-soft-lg active:scale-95 transition-all group"
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform shadow-inner">
            <QrCode className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Terima</span>
        </button>
      </div>

      {/* 4. Daily Transfer Limit Progress Card */}
      <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Batas Transfer Harian
            </h4>
          </div>
          <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
            Sisa: {formatRupiah(limitData?.remaining_limit || 2000000)}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              limitPercent >= 90 ? 'bg-rose-500' : limitPercent >= 70 ? 'bg-amber-500' : 'bg-teal-500'
            }`}
            style={{ width: `${limitPercent}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-[11px] text-slate-400 mt-2">
          <span>Terpakai: {formatRupiah(limitUsed)}</span>
          <span>Maksimal: {formatRupiah(limitMax)} / hari</span>
        </div>
      </div>

      {/* 5. Inflow vs Outflow Chart (Recharts) */}
      <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Arus Kas Saldo Dompet
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Perbandingan total uang masuk dan pengeluaran belanja kantin
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSummaryDays(7)}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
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
              className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                summaryDays === 30
                  ? 'bg-white dark:bg-dark-card text-teal-600 dark:text-teal-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              30 Hari
            </button>
          </div>
        </div>

        {/* Inflow / Outflow Highlights */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/30">
            <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">Total Masuk</span>
            <p className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
              {formatRupiah(summaryData?.total_inflow || 0)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/30">
            <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400">Total Keluar</span>
            <p className="text-sm font-black text-rose-700 dark:text-rose-300 mt-0.5">
              {formatRupiah(summaryData?.total_outflow || 0)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/30">
            <span className="text-[10px] uppercase font-bold text-teal-700 dark:text-teal-400">Perubahan Bersih</span>
            <p className="text-sm font-black text-teal-700 dark:text-teal-300 mt-0.5">
              {formatRupiah(summaryData?.net_change || 0)}
            </p>
          </div>
        </div>

        {/* Chart */}
        <div className="h-56 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="Masuk" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Keluar" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Belum ada riwayat aktivitas dalam periode ini
            </div>
          )}
        </div>
      </div>

      {/* 6. Favorite Contacts Quick Row */}
      {contacts.length > 0 && (
        <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
          <div className="flex items-center justify-between mb-3">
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
              Kelola Kontak
            </button>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {contacts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleQuickTransferContact(c)}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all shrink-0 min-w-[70px] group"
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-400 text-white flex items-center justify-center font-bold text-sm shadow-sm group-hover:scale-105 transition-transform">
                  {c.alias ? c.alias.charAt(0) : 'U'}
                </div>
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[68px] text-center">
                  {c.alias || 'Teman'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 7. 5 Recent Transactions */}
      <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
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
              const isPositive = tx.type === 'TOPUP' || tx.type === 'TRANSFER_IN' || tx.type === 'PAYMENT_IN';
              return (
                <div
                  key={tx.id}
                  onClick={() => navigate(`/transaksi/${tx.id}`)}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-2xl px-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Badge type={tx.type} />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[180px] sm:max-w-xs">
                        {tx.description || (isPositive ? 'Penerimaan Saldo' : 'Pengeluaran Saldo')}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatDate(tx.created_at, true)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-xs sm:text-sm font-black ${
                        isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isPositive ? '+' : '-'} {formatRupiah(tx.amount)}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Saldo: {formatRupiah(tx.balance_after)}
                    </p>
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
      <ReceiveModal
        isOpen={receiveOpen}
        onClose={() => setReceiveOpen(false)}
      />
      <PinSetupModal
        isOpen={pinSetupOpen}
        onClose={() => setPinSetupOpen(false)}
        onSuccess={fetchDashboardData}
      />
    </div>
  );
}
