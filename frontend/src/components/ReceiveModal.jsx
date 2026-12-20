import React, { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Copy, Share2, Check, QrCode } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

export default function ReceiveModal({ isOpen, onClose }) {
  const { user, wallet } = useAuth();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const walletNumber = wallet?.wallet_number || user?.wallet?.wallet_number || '';

  const handleCopy = async () => {
    if (!walletNumber) return;
    try {
      await copyToClipboard(walletNumber);
      setCopied(true);
      showToast('Nomor dompet berhasil disalin!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Gagal menyalin nomor dompet', 'error');
    }
  };

  const handleShare = async () => {
    if (!walletNumber || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: 'Nomor DompetKu Saya',
        text: `Halo, transfer saldo kantin kampus ke nomor DompetKu saya: ${walletNumber} (${user?.name || 'Mahasiswa'})`,
      });
    } catch (error) {
      if (error?.name !== 'AbortError') {
        showToast('Gagal membagikan nomor dompet', 'error');
      }
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Terima Saldo / QR Dompet"
      subtitle="Tunjukkan QR code ini ke teman untuk menerima transfer saldo"
    >
      <div className="flex flex-col items-center text-center py-2">
        {/* QR Code Container */}
        <div className="p-4 bg-white rounded-3xl border-2 border-slate-200 dark:border-slate-700 shadow-md mb-4">
          <QRCodeSVG
            value={walletNumber || '0000000000'}
            size={180}
            level="H"
            includeMargin
          />
        </div>

        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
          Nomor DompetKu
        </p>
        <h4 className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1 mb-1">
          {walletNumber || '—'}
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Atas Nama: <strong className="text-teal-600 dark:text-teal-400">{user?.name}</strong>
        </p>

        {/* Buttons */}
        <div
          className={`grid ${
            typeof navigator !== 'undefined' && typeof navigator.share === 'function'
              ? 'grid-cols-2'
              : 'grid-cols-1'
          } gap-3 w-full`}
        >
          <Button
            variant="outline"
            fullWidth
            onClick={handleCopy}
            icon={copied ? Check : Copy}
          >
            {copied ? 'Tersalin!' : 'Salin Nomor'}
          </Button>
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <Button
              variant="primary"
              fullWidth
              onClick={handleShare}
              icon={Share2}
            >
              Bagikan QR
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
