import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { getErrorMessage } from '../utils/errorHandler';
import Input from '../components/Input';
import Button from '../components/Button';
import { Wallet, User, Mail, Lock, Eye, EyeOff, ShieldCheck, Check, ArrowRight } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Password strength calculation
  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) || /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 1) return { score: 1, label: 'Lemah', color: 'bg-rose-500' };
    if (score === 2) return { score: 2, label: 'Cukup', color: 'bg-amber-500' };
    if (score === 3) return { score: 3, label: 'Kuat', color: 'bg-teal-500' };
    return { score: 4, label: 'Sangat Kuat', color: 'bg-emerald-500' };
  }, [password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('Semua kolom formulir wajib diisi');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await authApi.register({ name, email, password });
      login(data.user, data.token);
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-dark-bg">
      {/* Left split on Desktop */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-gradient-to-br from-teal-900 via-teal-950 to-slate-950 p-12 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-2.5 z-10">
          <div className="w-10 h-10 rounded-2xl bg-teal-500 flex items-center justify-center text-white shadow-glow-teal">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-xl font-black tracking-tight text-white">DompetKu</span>
        </div>

        <div className="z-10 max-w-md my-auto">
          <h2 className="text-3xl font-extrabold tracking-tight leading-snug">
            Buka Akun Dompet Digital Kantin Kampus
          </h2>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            Dapatkan langsung nomor dompet virtual 10 digit eksklusif mahasiswa dan nikmati kemudahan transaksi harian.
          </p>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <Check className="w-3.5 h-3.5" />
              </div>
              <span>Gratis tanpa biaya administrasi bulanan</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-6 h-6 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <span>Proteksi saldo & verifikasi PIN 6-digit</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500 z-10">
          &copy; 2026 DompetKu Kampus.
        </p>
      </div>

      {/* Right Form */}
      <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-12 max-w-lg mx-auto w-full">
        <div className="lg:hidden flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-2xl bg-teal-500 flex items-center justify-center text-white shadow-glow-teal">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-lg font-black text-slate-900 dark:text-white">DompetKu</span>
        </div>

        <div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white">
            Daftar Akun Baru
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Lengkapi data diri mahasiswa untuk membuat dompet virtual.
          </p>
        </div>

        {error && (
          <div className="mt-5 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="Nama Lengkap"
            placeholder="Contoh: Budi Santoso"
            icon={User}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Email Kampus"
            type="email"
            placeholder="budi@kampus.id"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div>
            <Input
              label="Kata Sandi (Min 6 Karakter)"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              icon={Lock}
              endIcon={showPassword ? EyeOff : Eye}
              onEndIconClick={() => setShowPassword(!showPassword)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {/* Password Strength Indicator */}
            {password && (
              <div className="mt-2">
                <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  <span>Kekuatan Kata Sandi:</span>
                  <span className="font-bold">{passwordStrength.label}</span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-full flex-1 rounded-full transition-all ${
                        step <= passwordStrength.score ? passwordStrength.color : 'bg-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              isLoading={loading}
              icon={ArrowRight}
            >
              Buat Dompet Sekarang
            </Button>
          </div>
        </form>

        <p className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Sudah memiliki akun?{' '}
          <Link
            to="/login"
            className="font-bold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
