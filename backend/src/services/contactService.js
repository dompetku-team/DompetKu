const { AppError } = require('../middleware/errorHandler');
const { maskName } = require('../utils/masking');

class ContactService {
  constructor(walletRepo) {
    this.walletRepo = walletRepo;
  }

  async getContacts(userId) {
    const contacts = await this.walletRepo.findSavedContactsByUserId(userId);
    const enriched = await Promise.all(
      contacts.map(async (c) => {
        const wallet = await this.walletRepo.findWalletWithOwnerByNumber(c.wallet_number);
        return {
          id: c.id,
          wallet_number: c.wallet_number,
          alias: c.alias,
          owner_name_masked: wallet ? maskName(wallet.owner_name) : 'Pengguna',
          created_at: c.created_at,
        };
      })
    );
    return enriched;
  }

  async addContact(userId, { wallet_number, alias }) {
    if (!wallet_number || !alias) {
      throw new AppError(400, 'VALIDATION_ERROR', 'wallet_number dan alias wajib diisi');
    }

    const trimmedWallet = String(wallet_number).trim();
    const trimmedAlias = String(alias).trim();

    // 1. Check self contact
    const userWallet = await this.walletRepo.findWalletByUserId(userId);
    if (userWallet && String(userWallet.wallet_number) === trimmedWallet) {
      throw new AppError(422, 'SELF_CONTACT', 'Tidak dapat menyimpan nomor dompet sendiri sebagai kontak');
    }

    // 2. Check destination wallet exists
    const targetWallet = await this.walletRepo.findWalletWithOwnerByNumber(trimmedWallet);
    if (!targetWallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Nomor dompet tujuan tidak ditemukan');
    }

    // 3. Check duplicate
    const existing = await this.walletRepo.findSavedContact(userId, trimmedWallet);
    if (existing) {
      throw new AppError(409, 'CONTACT_EXISTS', 'Kontak dengan nomor dompet ini sudah tersimpan');
    }

    const created = await this.walletRepo.createSavedContact({
      user_id: userId,
      wallet_number: trimmedWallet,
      alias: trimmedAlias,
    });

    return {
      id: created.id,
      wallet_number: created.wallet_number,
      alias: created.alias,
      owner_name_masked: maskName(targetWallet.owner_name),
      created_at: created.created_at,
    };
  }

  async deleteContact(userId, contactId) {
    const contact = await this.walletRepo.findSavedContactById(contactId);
    if (!contact || Number(contact.user_id) !== Number(userId)) {
      throw new AppError(404, 'CONTACT_NOT_FOUND', 'Kontak tidak ditemukan');
    }

    await this.walletRepo.deleteSavedContact(contactId, userId);
    return {
      message: 'Kontak berhasil dihapus',
    };
  }
}

module.exports = ContactService;
