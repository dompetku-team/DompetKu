/**
 * Format number to Indonesian Rupiah (Intl.NumberFormat)
 * @param {number|string} amount
 * @param {boolean} withSymbol
 * @returns {string}
 */
export function formatRupiah(amount, withSymbol = true) {
  const num = Number(amount) || 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(num);

  return withSymbol ? `Rp${formatted}` : formatted;
}

/**
 * Format Date to Indonesian locale format
 * @param {string|Date} dateString
 * @param {boolean} includeTime
 * @returns {string}
 */
export function formatDate(dateString, includeTime = false) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '-';

  const options = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  };

  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }

  return new Intl.NumberFormat('id-ID').format ? date.toLocaleDateString('id-ID', options) : date.toISOString();
}

/**
 * Format relative date (Hari ini, Kemarin, or date)
 */
export function formatRelativeDateGroup(dateString) {
  if (!dateString) return 'Lainnya';
  const target = new Date(dateString);
  const now = new Date();

  const isToday =
    target.getDate() === now.getDate() &&
    target.getMonth() === now.getMonth() &&
    target.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    target.getDate() === yesterday.getDate() &&
    target.getMonth() === yesterday.getMonth() &&
    target.getFullYear() === yesterday.getFullYear();

  if (isToday) return 'Hari ini';
  if (isYesterday) return 'Kemarin';

  return target.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Mask string helper (e.g. for display)
 */
export function maskWalletNumber(num) {
  if (!num || num.length < 6) return num || '-';
  return `${num.slice(0, 3)}••••${num.slice(-3)}`;
}
