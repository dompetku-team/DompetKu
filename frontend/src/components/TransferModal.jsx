import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import AmountInput from './AmountInput';
import Button from './Button';
import Input from './Input';
import PinPad from './PinPad';
import { walletApi, contactApi } from '../services/api';
import { generateUUID } from '../utils/uuid';
import { getErrorMessage } from '../utils/errorHandler';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRupiah } from '../utils/formatters';
import { ArrowRight, UserCheck, CheckCircle2, BookmarkPlus, ArrowLeft, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function TransferWizard({ isOpen, onClose, onSuccess, initialContact }) {
  const navigate = useNavigate();
  const { user, refreshBalance } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState(1); // 1: Recipient, 2: Amount & Note, 3: PIN, 4: Success
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Form State
  const [walletNumber, setWalletNumber] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dailyLimit, setDailyLimit] = useState(null);

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState(() => generateUUID());
  const [transactionResult, setTransactionResult] = useState(null);

  // Saving contact state
  const [savingContact, setSavingContact] = useState(false);
  const [contactSaved, setContactSaved] = useState(false);

  // Reset or load initial contact
  useEffect(() => {
    if (isOpen) {
      fetchContacts();
      fetchLimit();
      setIdempotencyKey(generateUUID());
      if (initialContact) {
        setWalletNumber(initialContact.wallet_number);
        handleLookup(initialContact.wallet_number);
      }
    } else {
      resetForm();
    }
  }, [isOpen, initialContact]);

  const resetForm = () => {
    setStep(1);
    setWalletNumber('');
    setLookupResult(null);
    setLookupError('');
    setAmount('');
    setDescription('');
    setPin('');
    setPinError('');
    setSubmitting(false);
    setTransactionResult(null);
    setContactSaved(false);
  };

  const fetchContacts = async () => {
    setLoadingContacts(true);
    try {
      const data = await contactApi.getContacts();
      setContacts(data || []);
    } catch (e) {
      // ignore
    } finally {
      setLoadingContacts(false);
    }
  };

  const fetchLimit = async () => {
    try {
      const data = await walletApi.getLimit();
      setDailyLimit(data);
    } catch (e) {
      // ignore
    }
  };

  const handleLookup = async (numToLookup) => {
    const target = numToLookup || walletNumber;
    if (!target || target.length < 10) {
      setLookupError('Nomor dompet harus 10 digit angka');
      return;
    }
    if (user?.wallet?.wallet_number === target) {
      setLookupError('Tidak dapat transfer ke nomor dompet sendiri');
      return;
    }

    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await walletApi.lookup(target);
      setLookupResult(res);
      setStep(2);
    } catch (err) {
      setLookupError(getErrorMessage(err));
      setLookupResult(null);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAmountSubmit = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num < 1000) {
      return;
    }
    if (dailyLimit && num > dailyLimit.remaining_limit) {
      showToast(`Nominal melebihi sisa limit harian (${formatRupiah(dailyLimit.remaining_limit)})`, 'error');
      return;
    }
    setStep(3);
  };

  const handleCompletePin = async (completedPin) => {
    setSubmitting(true);
    setPinError('');

    try {
      const res = await walletApi.transfer({
        to_wallet_number: walletNumber,
        amount: Number(amount),
        pin: completedPin,
        description: description || undefined,
        idempotencyKey,
      });

      setTransactionResult(res);
      setStep(4);
      showToast('Transfer berhasil terkirim!');
      await refreshBalance();
      if (onSuccess) onSuccess(res);
    } catch (err) {
      const msg = getErrorMessage(err);
      setPinError(msg);
      setPin(''); // clear pin for retry
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveContact = async () => {
    if (contactSaved || savingContact) return;
    setSavingContact(true);
    try {
      await contactApi.addContact({
        wallet_number: walletNumber,
        alias: lookupResult?.name_masked,
      });
      setContactSaved(true);
      showToast('Kontak berhasil disimpan!');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        step === 1
          ? 'Transfer Saldo'
          : step === 2
          ? 'Nominal & Catatan'
          : step === 3
          ? 'Konfirmasi & PIN'
          : 'Transfer Berhasil'
      }
      subtitle={
        step === 1
          ? 'Langkah 1/3: Pilih atau cari nomor penerima'
          : step === 2
          ? 'Langkah 2/3: Masukkan jumlah uang yang ingin dikirim'
          : step === 3
          ? 'Langkah 3/3: Verifikasi keamanan transaksi'
          : 'Bukti transaksi berhasil diproses'
      }
    >
      {/* STEP 1: Select Recipient */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <Input
              label="Nomor Dompet Penerima (10 Digit)"
              placeholder="Contoh: 1000000002"
              value={walletNumber}
              maxLength={10}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '');
                setWalletNumber(val);
                setLookupError('');
              }}
              error={lookupError}
            />

            <Button
              variant="primary"
              fullWidth
              className="mt-3"
              isLoading={lookupLoading}
              disabled={walletNumber.length < 10}
              onClick={() => handleLookup()}
              icon={UserCheck}
            >
              Cek Penerima
            </Button>
          </div>

          {/* Quick Contacts */}
          {contacts.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-dark-border">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Kontak Favorit
              </p>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setWalletNumber(c.wallet_number);
                      handleLookup(c.wallet_number);
                    }}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-teal-50 dark:hover:bg-slate-800 text-left transition-all"
                  >
                    <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-xs shrink-0">
                      {c.alias ? c.alias.charAt(0) : 'U'}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {c.alias || 'Tanpa Nama'}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {c.wallet_number}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Amount & Note */}
      {step === 2 && (
        <form onSubmit={handleAmountSubmit} className="space-y-4">
          {/* Recipient Card */}
          <div className="flex items-center justify-between p-3.5 bg-teal-50/70 dark:bg-teal-950/40 rounded-2xl border border-teal-200/60 dark:border-teal-900/40">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-sm">
                {lookupResult?.name_masked ? lookupResult.name_masked.charAt(0) : 'U'}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {lookupResult?.name_masked || 'Penerima'}
                </p>
                <p className="text-xs text-slate-500 font-mono">{walletNumber}</p>
              </div>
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
            max={dailyLimit?.remaining_limit}
          />

          {dailyLimit && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sisa batas transfer hari ini: <strong>{formatRupiah(dailyLimit.remaining_limit)}</strong>
            </p>
          )}

          <Input
            label="Catatan Transfer (Opsional)"
            placeholder="Contoh: Uang makan siang, fotokopi"
            value={description}
            maxLength={100}
            onChange={(e) => setDescription(e.target.value)}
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

      {/* STEP 3: Summary & PinPad */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Penerima</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{lookupResult?.name_masked}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Nomor Dompet</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{walletNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Nominal Transfer</span>
              <span className="font-bold text-teal-600 dark:text-teal-400 text-sm">{formatRupiah(amount)}</span>
            </div>
            {description && (
              <div className="flex justify-between">
                <span className="text-slate-500">Catatan</span>
                <span className="text-slate-700 dark:text-slate-300 italic truncate max-w-[180px]">{description}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-800 font-bold">
              <span>Biaya Layanan</span>
              <span className="text-emerald-600">Gratis (Rp0)</span>
            </div>
          </div>

          <PinPad
            pin={pin}
            onChange={setPin}
            onComplete={handleCompletePin}
            error={pinError}
            disabled={submitting}
          />

          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setPin('');
                setPinError('');
                setStep(2);
              }}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-medium"
            >
              &larr; Ubah Nominal / Catatan
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Success Screen */}
      {step === 4 && (
        <div className="flex flex-col items-center text-center py-2 space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <p className="text-xs text-slate-500">Transfer Terkirim</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {formatRupiah(amount)}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              ke <strong className="text-slate-900 dark:text-white">{lookupResult?.name_masked}</strong> ({walletNumber})
            </p>
          </div>

          {/* Action Buttons */}
          <div className="w-full space-y-2 pt-2">
            {!contactSaved && (
              <Button
                variant="secondary"
                fullWidth
                size="md"
                isLoading={savingContact}
                onClick={handleSaveContact}
                icon={BookmarkPlus}
              >
                Simpan ke Kontak Favorit
              </Button>
            )}

            {transactionResult?.transaction_id && (
              <Button
                variant="outline"
                fullWidth
                size="md"
                onClick={() => {
                  onClose();
                  navigate(`/transaksi/${transactionResult.transaction_id}`);
                }}
              >
                Lihat Struk Transaksi
              </Button>
            )}

            <Button variant="primary" fullWidth size="lg" onClick={onClose}>
              Selesai
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
