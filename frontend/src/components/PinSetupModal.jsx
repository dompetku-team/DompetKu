import React, { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import PinPad from './PinPad';
import { authApi } from '../services/api';
import { getErrorMessage } from '../utils/errorHandler';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ShieldCheck, KeyRound } from 'lucide-react';

export default function PinSetupModal({ isOpen, onClose, onSuccess }) {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const hasPin = user?.has_pin;

  // Step 1: old pin (if hasPin), Step 2: new pin, Step 3: confirm new pin
  const [step, setStep] = useState(hasPin ? 1 : 2);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    setStep(hasPin ? 1 : 2);
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setError('');
    onClose();
  };

  const handleOldPinComplete = (val) => {
    setOldPin(val);
    setError('');
    setStep(2);
  };

  const handleNewPinComplete = (val) => {
    setNewPin(val);
    setError('');
    setStep(3);
  };

  const handleConfirmPinComplete = async (val) => {
    if (val !== newPin) {
      setError('Konfirmasi PIN tidak cocok dengan PIN baru.');
      setConfirmPin('');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await authApi.setPin({
        pin: newPin,
        old_pin: hasPin ? oldPin : undefined,
      });

      showToast(hasPin ? 'PIN transaksi berhasil diubah!' : 'PIN transaksi berhasil dibuat!');
      await refreshProfile();
      if (onSuccess) onSuccess();
      handleClose();
    } catch (err) {
      setError(getErrorMessage(err));
      setConfirmPin('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={hasPin ? 'Ubah PIN Transaksi' : 'Atur PIN Transaksi'}
      subtitle={
        step === 1
          ? 'Masukkan PIN lama Anda saat ini'
          : step === 2
          ? 'Buat 6 digit PIN baru yang aman'
          : 'Konfirmasi 6 digit PIN baru Anda'
      }
    >
      {step === 1 && (
        <PinPad
          pin={oldPin}
          onChange={setOldPin}
          onComplete={handleOldPinComplete}
          error={error}
          title="Masukkan PIN Lama"
          subtitle="Verifikasi bahwa Anda adalah pemilik akun"
        />
      )}

      {step === 2 && (
        <PinPad
          pin={newPin}
          onChange={setNewPin}
          onComplete={handleNewPinComplete}
          error={error}
          title="Masukkan PIN Baru"
          subtitle="Gunakan 6 digit angka yang mudah Anda ingat"
        />
      )}

      {step === 3 && (
        <div className="space-y-4">
          <PinPad
            pin={confirmPin}
            onChange={setConfirmPin}
            onComplete={handleConfirmPinComplete}
            error={error}
            disabled={loading}
            title="Konfirmasi PIN Baru"
            subtitle="Ketik ulang 6 digit PIN untuk memastikan tidak ada kesalahan"
          />

          <div className="text-center">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setConfirmPin('');
                setError('');
                setStep(2);
              }}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-medium"
            >
              &larr; Ubah PIN Baru
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
