import React, { useState } from 'react';
import Modal from './Modal';
import AmountInput from './AmountInput';
import Button from './Button';
import { walletApi } from '../services/api';
import { generateUUID } from '../utils/uuid';
import { getErrorMessage } from '../utils/errorHandler';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRupiah } from '../utils/formatters';
import { PlusCircle, CheckCircle2 } from 'lucide-react';

export default function TopupModal({ isOpen, onClose, onSuccess }) {
  const { refreshBalance } = useAuth();
  const { showToast } = useToast();

  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUUID());

  const handleClose = () => {
    setAmount('');
    setError('');
    setSuccessData(null);
    setIdempotencyKey(generateUUID());
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num < 1000) {
      setError('Nominal top-up minimal Rp1.000');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await walletApi.topup({
        amount: num,
        idempotencyKey,
      });

      setSuccessData(res);
      showToast(`Top-up ${formatRupiah(num)} berhasil!`);
      await refreshBalance();
      if (onSuccess) onSuccess(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={successData ? 'Top-up Berhasil' : 'Top-up Saldo Dompet'}
      subtitle={successData ? 'Saldo Anda telah diperbarui' : 'Isi saldo instan untuk belanja di kantin kampus'}
    >
      {successData ? (
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Nominal Top-up</p>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {formatRupiah(successData.amount || amount)}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Saldo Sekarang: <strong className="text-teal-600">{formatRupiah(successData.balance)}</strong>
          </p>

          <Button variant="primary" fullWidth className="mt-6" onClick={handleClose}>
            Selesai
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <AmountInput
            value={amount}
            onChange={(val) => {
              setAmount(val);
              setError('');
            }}
            min={1000}
            error={error}
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              isLoading={loading}
              disabled={!amount || Number(amount) < 1000}
              icon={PlusCircle}
            >
              Top-up Sekarang
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
