/**
 * CSV Formatting and Injection Prevention Utility
 * Header persis: tanggal,jenis,nominal,saldo_sebelum,saldo_sesudah,keterangan,reference_id
 */
function escapeCsvField(val) {
  if (val === null || val === undefined) return '';
  let str = String(val);
  // Cegah CSV injection: awalan = + - @ pada keterangan diberi tanda petik satu di depan
  if (/^[=+\-@]/.test(str)) {
    str = "'" + str;
  }
  // Escape tanda kutip dan koma
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generateTransactionsCsv(transactions) {
  const header = 'tanggal,jenis,nominal,saldo_sebelum,saldo_sesudah,keterangan,reference_id';
  const rows = transactions.map((t) => {
    return [
      escapeCsvField(t.created_at),
      escapeCsvField(t.type),
      escapeCsvField(t.amount),
      escapeCsvField(t.balance_before),
      escapeCsvField(t.balance_after),
      escapeCsvField(t.description || ''),
      escapeCsvField(t.reference_id),
    ].join(',');
  });
  return [header, ...rows].join('\r\n');
}

module.exports = {
  escapeCsvField,
  generateTransactionsCsv,
};
