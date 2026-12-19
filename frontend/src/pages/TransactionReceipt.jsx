import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { walletApi } from '../services/api';
import { formatRupiah, formatDate } from '../utils/formatters';
import { copyToClipboard } from '../utils/clipboard';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { Skeleton } from '../components/Skeleton';
import { useToast } from '../context/ToastContext';
import {
  ArrowLeft,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  Wallet,
  Receipt,
  Share2,
} from 'lucide-react';

export default function TransactionReceipt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [transaction, setTransaction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    async function loadTx() {
      try {
        const data = await walletApi.getTransactionDetail(id);
        setTransaction(data);
      } catch (err) {
        showToast('Gagal memuat detail transaksi', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadTx();
  }, [id, showToast]);

  const handleCopyRef = async () => {
    if (!transaction?.reference_id) return;
    try {
      await copyToClipboard(transaction.reference_id);
      setCopiedRef(true);
      showToast('Reference ID berhasil disalin!');
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      showToast('Gagal menyalin Reference ID', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 py-8 space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Struk Tidak Ditemukan
        </h3>
        <Button variant="primary" className="mt-4" onClick={() => navigate('/riwayat')}>
          Kembali ke Riwayat
        </Button>
      </div>
    );
  }

  const isPositive =
    transaction.type === 'TOPUP' ||
    transaction.type === 'TRANSFER_IN' ||
    transaction.type === 'PAYMENT_IN';

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-5">
      {/* Top back button (no print) */}
      <div className="no-print flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handlePrint} icon={Printer}>
            Cetak Struk
          </Button>
        </div>
      </div>

      {/* RECEIPT PAPER CONTAINER */}
      <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-200 dark:border-dark-border shadow-soft-lg p-6 sm:p-8 relative overflow-hidden">
        {/* Receipt Header */}
        <div className="text-center pb-6 border-b border-dashed border-slate-200 dark:border-dark-border">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 text-white flex items-center justify-center mx-auto mb-2 shadow-glow-teal">
            <Wallet className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black bg-gradient-to-r from-teal-600 to-emerald-600 dark:from-teal-400 dark:to-emerald-400 bg-clip-text text-transparent">
            DompetKu Kantin Kampus
          </h2>
          <p className="text-[11px] text-slate-400 uppercase tracking-widest mt-0.5">
            Bukti Transaksi Resmi
          </p>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-full text-xs font-bold mt-4">
            <CheckCircle2 className="w-4 h-4" />
            <span>TRANSAKSI BERHASIL</span>
          </div>

          <div className="mt-4">
            <p className="text-xs text-slate-400">Total Transaksi</p>
            <h1
              className={`text-3xl font-black mt-1 ${
                isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {isPositive ? '+' : '-'} {formatRupiah(transaction.amount)}
            </h1>
          </div>
        </div>

        {/* Receipt Details Breakdown */}
        <div className="py-6 space-y-3.5 text-xs border-b border-dashed border-slate-200 dark:border-dark-border">
          <div className="flex justify-between items-center">
            <span className="text-slate-500">Jenis Transaksi</span>
            <Badge type={transaction.type} size="sm" />
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-500">Waktu & Tanggal</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {formatDate(transaction.created_at, true)}
            </span>
          </div>

          {transaction.counterparty && (
            <div className="flex justify-between items-center">
              <span className="text-slate-500">
                {transaction.type === 'TRANSFER_OUT'
                  ? 'Penerima'
                  : transaction.type === 'PAYMENT'
                  ? 'Merchant Kantin'
                  : 'Pengirim'}
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {transaction.counterparty.name} ({transaction.counterparty.wallet_number})
              </span>
            </div>
          )}

          {transaction.description && (
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Keterangan</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 italic">
                {transaction.description}
              </span>
            </div>
          )}

          <div className="flex justify-between items-center">
            <span className="text-slate-500">Saldo Sebelum</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {formatRupiah(transaction.balance_before)}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-500">Saldo Sesudah</span>
            <span className="font-mono font-bold text-teal-600 dark:text-teal-400">
              {formatRupiah(transaction.balance_after)}
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-500">Biaya Admin</span>
            <span className="font-semibold text-emerald-600">Rp0 (Gratis)</span>
          </div>
        </div>

        {/* Reference ID Footer */}
        <div className="pt-6 text-center space-y-2">
          <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            ID Referensi (Audit Trail)
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 select-all">
              {transaction.reference_id || transaction.id}
            </span>
            <button
              type="button"
              onClick={handleCopyRef}
              className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 transition-colors"
              title="Salin Reference ID"
            >
              {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[10px] text-slate-400 mt-4 italic">
            Simpan bukti struk ini untuk keperluan verifikasi pembayaran kantin kampus.
          </p>
        </div>
      </div>
    </div>
  );
}
