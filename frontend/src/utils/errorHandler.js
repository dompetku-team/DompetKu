/**
 * Indonesian Error Message Mapper for DompetKu Backend Error Codes
 */
export function getErrorMessage(error) {
  if (!error) return 'Terjadi kesalahan sistem. Silakan coba lagi.';

  // If response exists from axios
  const data = error.response?.data;
  const status = error.response?.status;
  const code = data?.code;

  if (code) {
    switch (code) {
      case 'INSUFFICIENT_BALANCE':
        return 'Saldo Anda tidak mencukupi untuk melakukan transaksi ini.';
      case 'DAILY_LIMIT_EXCEEDED':
        return 'Transaksi ditolak karena melebihi batas transfer harian (Rp2.000.000).';
      case 'INVALID_AMOUNT':
        return 'Nominal transaksi tidak valid (minimal Rp1.000).';
      case 'SELF_TRANSFER':
        return 'Anda tidak dapat melakukan transfer ke nomor dompet sendiri.';
      case 'WALLET_NOT_FOUND':
        return 'Nomor dompet tujuan tidak ditemukan. Periksa kembali nomor yang Anda masukkan.';
      case 'MERCHANT_NOT_FOUND':
        return 'Merchant kantin tidak ditemukan atau sedang tidak aktif.';
      case 'PIN_NOT_SET':
        return 'PIN transaksi belum diatur. Silakan atur PIN 6-digit terlebih dahulu di menu Profil.';
      case 'INVALID_PIN': {
        const remaining = data?.remaining_attempts;
        if (remaining !== undefined) {
          return `PIN transaksi salah. Sisa kesempatan: ${remaining} kali sebelum akun terkunci.`;
        }
        return 'PIN transaksi salah. Silakan coba lagi.';
      }
      case 'PIN_LOCKED': {
        const lockedUntil = data?.locked_until;
        if (lockedUntil) {
          const date = new Date(lockedUntil);
          const timeStr = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
          return `Akun Anda terkunci sementara hingga ${timeStr} WIB karena 5 kali salah PIN.`;
        }
        return 'Akun Anda terkunci sementara karena 5 kali salah PIN. Coba lagi dalam 15 menit.';
      }
      case 'EMAIL_EXISTS':
        return 'Email ini sudah terdaftar. Silakan gunakan email lain atau login.';
      case 'INVALID_CREDENTIALS':
        return 'Email atau kata sandi yang Anda masukkan salah.';
      case 'OLD_PIN_INCORRECT':
        return 'PIN lama yang Anda masukkan tidak sesuai.';
      case 'OLD_PASSWORD_INCORRECT':
        return 'Kata sandi lama yang Anda masukkan salah.';
      case 'CONTACT_ALREADY_EXISTS':
        return 'Nomor dompet ini sudah tersimpan dalam daftar kontak Anda.';
      case 'CANNOT_ADD_SELF_CONTACT':
        return 'Anda tidak dapat menyimpan nomor dompet sendiri sebagai kontak.';
      case 'CONTACT_NOT_FOUND':
        return 'Kontak tidak ditemukan.';
      default:
        return data.message || 'Terjadi kesalahan pada transaksi.';
    }
  }

  // Fallback by status code
  if (status === 401) {
    return 'Sesi Anda telah berakhir. Silakan login kembali.';
  }
  if (status === 403) {
    return data?.message || 'Akses ditolak.';
  }
  if (status === 404) {
    return 'Data yang diminta tidak ditemukan.';
  }
  if (status === 429) {
    return 'Terlalu banyak permintaan. Silakan tunggu beberapa saat lagi.';
  }
  if (status >= 500) {
    return 'Server sedang mengalami gangguan. Silakan coba beberapa saat lagi.';
  }

  return error.message || 'Koneksi ke server terputus. Periksa jaringan Anda.';
}
