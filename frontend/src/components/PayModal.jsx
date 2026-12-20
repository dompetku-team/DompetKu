import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import AmountInput from './AmountInput';
import Button from './Button';
import Input from './Input';
import PinPad from './PinPad';
import { merchantApi, walletApi } from '../services/api';
import { generateUUID } from '../utils/uuid';
import { getErrorMessage } from '../utils/errorHandler';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRupiah } from '../utils/formatters';
import { ShoppingBag, QrCode, CheckCircle2, Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PayModal({ isOpen, onClose, onSuccess }) {
  const navigate = useNavigate();
  const { refreshBalance } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(1); // 1: Select Merchant, 2: Amount & Note, 3: PIN, 4: Success
  const [merchants, setMerchants] = useState([]);
  const [loadingMerchants, setLoadingMerchants] = useState(false);

  const [selectedMerchant, setSelectedMerchant] = useState(null);
  const [manualCode, setManualCode] = useState('');
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUUID());
  const [payResult, setPayResult] = useState(null);

  useEffect(() => {
    if (isOpen) {
      fetchMerchants();
      setIdempotencyKey(generateUUID());
    } else {
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setStep(1);
    setSelectedMerchant(null);
    setManualCode('');
    setAmount('');
    setNote('');
    setPin('');
    setPinError('');
    setSubmitting(false);
    setPayResult(null);
  };

  const fetchMerchants = async () => {
    setLoadingMerchants(true);
    try {
      const data = await merchantApi.getMerchants();
      setMerchants(data || []);
    } catch (e) {
      // ignore
    } finally {
      setLoadingMerchants(false);
    }
  };

  const handleSelectMerchant = (merchant) => {
    setSelectedMerchant(merchant);
    setStep(2);
  };

  const handleManualCodeSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const found = merchants.find(
      (m) => m.merchant_code.toUpperCase() === manualCode.trim().toUpperCase()
    );
    if (found) {
      setSelectedMerchant(found);
    } else {
      setSelectedMerchant({
        merchant_code: manualCode.trim().toUpperCase(),
        name: `Merchant ${manualCode.trim().toUpperCase()}`,
      });
    }
    setScanModalOpen(false);
    setStep(2);
  };

  const handleAmountSubmit = (e) => {
    e.preventDefault();
    if (!amount || Number(amount) < 1000) return;
    setStep(3);
  };

  const handleCompletePin = async (completedPin) => {
    setSubmitting(true);
    setPinError('');

    try {
      const res = await walletApi.pay({
        merchant_code: selectedMerchant.merchant_code,
        amount: Number(amount),
        pin: completedPin,
        note: note || undefined,
        idempotencyKey,
      });

      setPayResult(res);
      setStep(4);
      showToast('Pembayaran kantin berhasil!');
      await refreshBalance();
      if (onSuccess) onSuccess(res);
    } catch (err) {
      setPinError(getErrorMessage(err));
      setPin('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          step === 1
            ? 'Bayar Kantin Kampus'
            : step === 2
            ? 'Nominal Pembayaran'
            : step === 3
            ? 'PIN Transaksi'
            : 'Pembayaran Sukses'
        }
        subtitle={
          step === 1
            ? 'Pilih merchant kantin atau masukkan kode merchant'
            : step === 2
            ? `Bayar ke ${selectedMerchant?.name}`
            : step === 3
            ? 'Masukkan 6 digit PIN dompet Anda'
            : 'Transaksi telah selesai'
        }
      >
        {/* STEP 1: Select Merchant */}
        {step === 1 && (
          <div className="space-y-4">
            {/* Scan QR / Manual Code button */}
            <div className="flex gap-2">
              <Button
                variant="secondary"
                fullWidth
                size="md"
                icon={QrCode}
                onClick={() => setScanModalOpen(true)}
              >
                Pindai / Masukkan Kode QR
              </Button>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Pilih Merchant Kantin
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto">
                {merchants.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMerchant(m)}
                    className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-slate-800 text-left transition-all group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Store className="w-5 h-5" />
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {m.name}
                      </p>
                      <span className="inline-block px-1.5 py-0.5 text-[9px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 rounded">
                        {m.merchant_code}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Amount & Note */}
        {step === 2 && (
          <form onSubmit={handleAmountSubmit} className="space-y-4">
            <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/40 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 flex items-center justify-between">
              <div>
                <p className="text-xs text-amber-800 dark:text-amber-300 font-semibold">Tujuan Pembayaran:</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{selectedMerchant?.name}</p>
                <p className="text-[10px] font-mono text-slate-500">{selectedMerchant?.merchant_code}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Ganti
              </button>
            </div>

            <AmountInput
              value={amount}
              onChange={setAmount}
              min={1000}
              label="Total Tagihan Kantin"
            />

            <Input
              label="Catatan Pesanan (Opsional)"
              placeholder="Contoh: Nasi ayam + es teh manis"
              value={note}
              maxLength={100}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setStep(1)} className="w-1/3">
                Kembali
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                size="lg"
                disabled={!amount || Number(amount) < 1000}
              >
                Lanjutkan
              </Button>
            </div>
          </form>
        )}

        {/* STEP 3: Summary & PIN */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Merchant</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedMerchant?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kode Merchant</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">{selectedMerchant?.merchant_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Bayar</span>
                <span className="font-bold text-amber-600 dark:text-amber-400 text-sm">{formatRupiah(amount)}</span>
              </div>
              {note && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Pesanan</span>
                  <span className="text-slate-700 dark:text-slate-300 italic">{note}</span>
                </div>
              )}
            </div>

            <PinPad
              pin={pin}
              onChange={setPin}
              onComplete={handleCompletePin}
              error={pinError}
              disabled={submitting}
            />
          </div>
        )}

        {/* STEP 4: Success */}
        {step === 4 && (
          <div className="flex flex-col items-center text-center py-2 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <p className="text-xs text-slate-500">Pembayaran Berhasil</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {formatRupiah(amount)}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                ke <strong className="text-slate-900 dark:text-white">{selectedMerchant?.name}</strong>
              </p>
            </div>

            <div className="w-full space-y-2 pt-2">
              {payResult?.transaction_id && (
                <Button
                  variant="outline"
                  fullWidth
                  size="md"
                  onClick={() => {
                    onClose();
                    navigate(`/transaksi/${payResult.transaction_id}`);
                  }}
                >
                  Lihat Struk Pembayaran
                </Button>
              )}
              <Button variant="primary" fullWidth size="lg" onClick={onClose}>
                Selesai
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Code / Scan QR Dialog */}
      <Modal
        isOpen={scanModalOpen}
        onClose={() => setScanModalOpen(false)}
        title="Pindai / Masukkan Kode QR"
        subtitle="Ketik kode merchant yang tertera pada kasir kantin"
      >
        <form onSubmit={handleManualCodeSubmit} className="space-y-4">
          <Input
            label="Kode Merchant"
            placeholder="Contoh: KANTIN-001"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            autoFocus
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            size="lg"
            disabled={!manualCode.trim()}
          >
            Lanjutkan ke Pembayaran
          </Button>
        </form>
      </Modal>
    </>
  );
}
