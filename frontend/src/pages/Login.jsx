import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { getErrorMessage } from '../utils/errorHandler';
import Input from '../components/Input';
import Button from '../components/Button';
import { Wallet, Mail, Lock, Eye, EyeOff, ShieldCheck, Zap, ArrowRight } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Email dan kata sandi wajib diisi');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await authApi.login({ email, password });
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
        {/* Decorative Circles */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center gap-2.5 z-10">
          <div className="w-10 h-10 rounded-2xl bg-teal-500 flex items-center justify-center text-white shadow-glow-teal">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-xl font-black tracking-tight text-white">DompetKu</span>
        </div>

        <div className="z-10 max-w-md my-auto">
          <h2 className="text-3xl font-extrabold tracking-tight leading-snug">
            Selamat Datang Kembali di DompetKu Kantin Kampus
          </h2>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            Akses saldo, transfer instan ke teman sejurusan, dan nikmati makan siang tanpa repot membawa uang tunai.
          </p>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-6 h-6 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <span>Transfer antar dompet mahasiswa 100% gratis</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-200">
              <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
              <span>Transaksi dilindungi enkripsi & PIN 6 digit</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500 z-10">
          &copy; 2026 DompetKu Kampus. All rights reserved.
        </p>
      </div>

      {/* Right Form */}
      <div className="flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-12 max-w-lg mx-auto w-full">
        {/* Mobile Logo */}
        <div className="lg:hidden flex items-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-2xl bg-teal-500 flex items-center justify-center text-white shadow-glow-teal">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-lg font-black text-slate-900 dark:text-white">DompetKu</span>
        </div>

        <div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white">
            Masuk ke Akun Anda
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gunakan email kampus dan kata sandi yang telah terdaftar.
          </p>
        </div>

        {error && (
          <div className="mt-5 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="nama@kampus.id"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Kata Sandi"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••"
            icon={Lock}
            endIcon={showPassword ? EyeOff : Eye}
            onEndIconClick={() => setShowPassword(!showPassword)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              isLoading={loading}
              icon={ArrowRight}
            >
              Masuk Sekarang
            </Button>
          </div>
        </form>

        <p className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Belum memiliki akun DompetKu?{' '}
          <Link
            to="/register"
            className="font-bold text-teal-600 dark:text-teal-400 hover:underline"
          >
            Daftar di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
