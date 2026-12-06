/**
 * Utility to calculate Asia/Jakarta (WIB, UTC+7) date range
 */
const JAKARTA_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getJakartaDateString(date = new Date()) {
  return JAKARTA_FORMATTER.format(date); // "YYYY-MM-DD"
}

function getJakartaDateRange(date = new Date()) {
  const dateString = getJakartaDateString(date);

  const startOfDay = new Date(`${dateString}T00:00:00+07:00`);
  const endOfDay = new Date(`${dateString}T23:59:59.999+07:00`);

  return {
    dateString,
    startOfDay,
    endOfDay,
  };
}

function parseJakartaDate(dateStr, isEndOfDay = false) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) {
    return Number.isNaN(dateStr.getTime()) ? null : dateStr;
  }
  const str = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const time = isEndOfDay ? '23:59:59.999' : '00:00:00.000';
    return new Date(`${str}T${time}+07:00`);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Returns array of N consecutive dates in Jakarta timezone ending today (chronological order)
 */
function getLastNDaysJakarta(n) {
  const dates = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    dates.push(getJakartaDateString(d));
  }
  return dates;
}

module.exports = {
  getJakartaDateString,
  getTodayJakartaDate: getJakartaDateString,
  getJakartaDateRange,
  parseJakartaDate,
  getLastNDaysJakarta,
};
