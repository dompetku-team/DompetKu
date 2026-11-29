import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { walletApi } from '../services/api';
import { formatRupiah, formatDate, formatRelativeDateGroup } from '../utils/formatters';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Input from '../components/Input';
import { TransactionListSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import {
  History,
  Download,
  Search,
  Filter,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react';

const FILTER_TYPES = [
  { label: 'Semua', value: 'ALL' },
  { label: 'Top Up', value: 'TOPUP' },
  { label: 'Transfer Masuk', value: 'TRANSFER_IN' },
  { label: 'Transfer Keluar', value: 'TRANSFER_OUT' },
  { label: 'Pembayaran Kantin', value: 'PAYMENT' },
];

export default function Riwayat() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  // Filters
  const [selectedType, setSelectedType] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, total_pages: 1, limit: 15 });

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await walletApi.getTransactions({
        page,
        limit: 15,
        type: selectedType,
        from: fromDate || undefined,
        to: toDate || undefined,
        q: searchQuery.trim() || undefined,
      });

      setTransactions(res.transactions || []);
      setPagination(
        res.pagination || { page: 1, limit: 15, total: res.transactions?.length || 0, total_pages: 1 }
      );
    } catch (err) {
      showToast('Gagal memuat riwayat transaksi', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, selectedType, fromDate, toDate, searchQuery, showToast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleExportCsv = async () => {
    setDownloadingCsv(true);
    try {
      const blob = await walletApi.exportCsv();
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `dompetku_mutasi_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('Export CSV berhasil diunduh!');
    } catch (err) {
      showToast('Gagal mengunduh CSV mutasi', 'error');
    } finally {
      setDownloadingCsv(false);
    }
  };

  // Group transactions by date
  const groupedTransactions = transactions.reduce((acc, tx) => {
    const groupKey = formatRelativeDateGroup(tx.created_at);
    if (!acc[groupKey]) acc[groupKey] = [];
    acc[groupKey].push(tx);
    return acc;
  }, {});

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Riwayat Transaksi
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Semua catatan mutasi ledger saldo dompet digital Anda
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          isLoading={downloadingCsv}
          onClick={handleExportCsv}
          icon={Download}
        >
          Export Laporan (.CSV)
        </Button>
      </div>

      {/* Filters Card */}
      <div className="p-5 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft space-y-4">
        {/* Type Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTER_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => {
                setSelectedType(t.value);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all ${
                selectedType === t.value
                  ? 'bg-teal-500 text-white shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search & Date Range */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="Cari catatan / keterangan..."
            icon={Search}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
          />

          <Input
            type="date"
            placeholder="Dari Tanggal"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />

          <Input
            type="date"
            placeholder="Sampai Tanggal"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Transactions List */}
      <div className="space-y-6">
        {loading ? (
          <TransactionListSkeleton count={8} />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={History}
            title="Tidak Ada Transaksi Ditemukan"
            description="Coba ubah kata kunci pencarian atau bersihkan filter tanggal Anda."
            actionLabel="Reset Semua Filter"
            onAction={() => {
              setSelectedType('ALL');
              setFromDate('');
              setToDate('');
              setSearchQuery('');
              setPage(1);
            }}
          />
        ) : (
          Object.entries(groupedTransactions).map(([dateGroup, items]) => (
            <div key={dateGroup} className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2">
                {dateGroup}
              </h4>

              <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-border divide-y divide-slate-100 dark:divide-dark-border shadow-soft overflow-hidden">
                {items.map((tx) => {
                  const isPositive = tx.type === 'TOPUP' || tx.type === 'TRANSFER_IN' || tx.type === 'PAYMENT_IN';
                  return (
                    <div
                      key={tx.id}
                      onClick={() => navigate(`/transaksi/${tx.id}`)}
                      className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Badge type={tx.type} />
                        <div>
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {tx.description || (isPositive ? 'Penerimaan Saldo' : 'Pengeluaran Saldo')}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {formatDate(tx.created_at, true)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p
                          className={`text-sm sm:text-base font-black ${
                            isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {isPositive ? '+' : '-'} {formatRupiah(tx.amount)}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Saldo Akhir: {formatRupiah(tx.balance_after)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination Controls */}
      {pagination.total_pages > 1 && (
        <div className="flex items-center justify-between p-4 bg-white dark:bg-dark-card rounded-2xl border border-slate-100 dark:border-dark-border">
          <p className="text-xs text-slate-500">
            Halaman <strong className="text-slate-800 dark:text-slate-200">{page}</strong> dari{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total_pages}</strong> ({pagination.total} transaksi)
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              icon={ChevronLeft}
            >
              Sebelumnya
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
              icon={ChevronRight}
            >
              Selanjutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
