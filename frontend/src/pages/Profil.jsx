import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { profileApi, contactApi, walletApi } from '../services/api';
import { getErrorMessage } from '../utils/errorHandler';
import { formatDate } from '../utils/formatters';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import PinSetupModal from '../components/PinSetupModal';

import {
  User,
  Shield,
  KeyRound,
  Users,
  Sun,
  Moon,
  LogOut,
  Plus,
  Trash2,
  Check,
  Lock,
  Wallet,
} from 'lucide-react';

export default function Profil() {
  const { user, wallet, logout, updateUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  // PIN modal
  const [pinModalOpen, setPinModalOpen] = useState(false);

  // Edit Name
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  // Change Password Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Contacts
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [newContactWallet, setNewContactWallet] = useState('');
  const [newContactAlias, setNewContactAlias] = useState('');
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState('');

  useEffect(() => {
    fetchContacts();
  }, []);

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

  const handleUpdateName = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      const res = await profileApi.updateProfile({ name: nameInput.trim() });
      updateUser({ name: res.user?.name || nameInput.trim() });
      setEditingName(false);
      showToast('Nama profil berhasil diperbarui!');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPasswordError('Kata sandi baru minimal 6 karakter');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi tidak cocok');
      return;
    }

    setSavingPassword(true);
    setPasswordError('');
    try {
      await profileApi.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });
      showToast('Kata sandi berhasil diubah!');
      setPasswordModalOpen(false);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (newContactWallet.length < 10) {
      setContactError('Nomor dompet harus 10 digit');
      return;
    }

    setSavingContact(true);
    setContactError('');
    try {
      await contactApi.addContact({
        wallet_number: newContactWallet,
        alias: newContactAlias.trim() || undefined,
      });
      showToast('Kontak baru berhasil disimpan!');
      setAddContactOpen(false);
      setNewContactWallet('');
      setNewContactAlias('');
      fetchContacts();
    } catch (err) {
      setContactError(getErrorMessage(err));
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      await contactApi.deleteContact(id);
      showToast('Kontak berhasil dihapus');
      setContacts((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* 1. Header Profile Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-400 text-white flex items-center justify-center font-black text-2xl shadow-soft">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              {user?.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{user?.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-mono text-[11px] font-bold">
                {wallet?.wallet_number || user?.wallet?.wallet_number}
              </span>
              <span className="text-[10px] text-slate-400">
                Terdaftar: {formatDate(user?.created_at)}
              </span>
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setNameInput(user?.name || '');
            setEditingName(true);
          }}
        >
          Ubah Nama
        </Button>
      </div>

      {/* 2. Security Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Keamanan & Autentikasi
          </h3>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-dark-border">
          {/* PIN Setup/Change */}
          <div className="py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                PIN Transaksi 6-Digit
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {user?.has_pin
                  ? 'PIN aktif dan melindungi transfer serta pembayaran belanja kantin.'
                  : 'PIN belum diatur! Wajib diatur untuk bertransaksi.'}
              </p>
            </div>
            <Button
              variant={user?.has_pin ? 'outline' : 'primary'}
              size="sm"
              onClick={() => setPinModalOpen(true)}
              icon={KeyRound}
            >
              {user?.has_pin ? 'Ganti PIN' : 'Atur PIN Sekarang'}
            </Button>
          </div>

          {/* Password Change */}
          <div className="py-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Kata Sandi Akun
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ganti kata sandi secara berkala untuk menjaga akun Anda tetap aman.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPasswordModalOpen(true)}
              icon={Lock}
            >
              Ubah Sandi
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Manage Saved Contacts */}
      <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Kontak Favorit Teman Kampus
            </h3>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAddContactOpen(true)}
            icon={Plus}
          >
            Tambah Kontak
          </Button>
        </div>

        {contacts.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">
            Belum ada kontak tersimpan. Simpan nomor dompet teman untuk transfer lebih cepat.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-xs shrink-0">
                    {c.alias ? c.alias.charAt(0) : 'U'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {c.alias || 'Teman'}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">{c.wallet_number}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteContact(c.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  title="Hapus Kontak"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Appearance & Preferences */}
      <div className="p-6 rounded-3xl bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border shadow-soft flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Tampilan & Mode Gelap
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Beralih antara tema gelap dan terang sesuai kenyamanan mata Anda.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          icon={isDark ? Sun : Moon}
        >
          {isDark ? 'Mode Terang' : 'Mode Gelap'}
        </Button>
      </div>

      {/* 5. Logout */}
      <div className="pt-2 text-center">
        <Button variant="danger" size="md" onClick={logout} icon={LogOut}>
          Keluar dari Akun
        </Button>
      </div>

      {/* MODALS */}
      <PinSetupModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
      />

      {/* Edit Name Modal */}
      <Modal
        isOpen={editingName}
        onClose={() => setEditingName(false)}
        title="Ubah Nama Lengkap"
      >
        <form onSubmit={handleUpdateName} className="space-y-4">
          <Input
            label="Nama Lengkap"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
            autoFocus
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={savingName}
            disabled={!nameInput.trim()}
          >
            Simpan Perubahan
          </Button>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Ganti Kata Sandi"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <Input
            label="Kata Sandi Lama"
            type="password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            required
          />
          <Input
            label="Kata Sandi Baru (Min 6 Karakter)"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            label="Konfirmasi Kata Sandi Baru"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            error={passwordError}
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={savingPassword}
            disabled={!oldPassword || !newPassword || !confirmPassword}
          >
            Perbarui Kata Sandi
          </Button>
        </form>
      </Modal>

      {/* Add Contact Modal */}
      <Modal
        isOpen={addContactOpen}
        onClose={() => setAddContactOpen(false)}
        title="Tambah Kontak Favorit"
        subtitle="Simpan nomor dompet rekan mahasiswa untuk kemudahan transfer"
      >
        <form onSubmit={handleAddContact} className="space-y-4">
          <Input
            label="Nomor Dompet (10 Digit)"
            placeholder="Contoh: 1000000002"
            value={newContactWallet}
            maxLength={10}
            onChange={(e) => setNewContactWallet(e.target.value.replace(/\D/g, ''))}
            required
            autoFocus
          />
          <Input
            label="Nama Panggilan / Alias (Opsional)"
            placeholder="Contoh: Siti, Andi Kelas B"
            value={newContactAlias}
            maxLength={50}
            onChange={(e) => setNewContactAlias(e.target.value)}
            error={contactError}
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={savingContact}
            disabled={newContactWallet.length < 10}
          >
            Simpan Kontak
          </Button>
        </form>
      </Modal>
    </div>
  );
}
