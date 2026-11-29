/**
 * Name masking utility
 * Tiap kata dalam nama: tampilkan 2 huruf pertama lalu sisanya diganti tanda bintang.
 * Kata dengan panjang <= 2 huruf cukup tampilkan 1 huruf lalu bintang.
 */
function maskName(name) {
  if (!name || typeof name !== 'string') return '';
  const words = name.trim().split(/\s+/);
  return words
    .map((word) => {
      if (word.length <= 2) {
        return word.charAt(0) + '*'.repeat(Math.max(1, word.length - 1));
      }
      return word.slice(0, 2) + '*'.repeat(word.length - 2);
    })
    .join(' ');
}

module.exports = {
  maskName,
};
