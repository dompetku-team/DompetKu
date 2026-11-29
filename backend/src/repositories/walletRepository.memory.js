/**
 * In-Memory Wallet & Transaction Repository
 * Simulates transactions with snapshot-and-rollback behavior.
 */
class InMemoryWalletRepository {
  constructor() {
    this.reset();
  }

  reset() {
    this.users = [];
    this.wallets = [];
    this.transactions = [];
    this.merchants = [];
    this.saved_contacts = [];
    this.idCounter = {
      user: 1,
      wallet: 1,
      transaction: 1,
      merchant: 1,
      saved_contact: 1,
    };
    this.isHealthy = true;
  }

  setHealthy(status) {
    this.isHealthy = Boolean(status);
  }

  async checkHealth() {
    if (!this.isHealthy) {
      throw new Error('Database connection failed');
    }
    return { ok: true, database: 'in-memory' };
  }

  // --- Transaction Runner ---
  async transaction(callback) {
    // Snapshot current state
    const snapshot = {
      users: JSON.parse(JSON.stringify(this.users)),
      wallets: JSON.parse(JSON.stringify(this.wallets)),
      transactions: JSON.parse(JSON.stringify(this.transactions)),
      merchants: JSON.parse(JSON.stringify(this.merchants)),
      saved_contacts: JSON.parse(JSON.stringify(this.saved_contacts)),
      idCounter: { ...this.idCounter },
    };

    try {
      const result = await callback(this);
      return result;
    } catch (error) {
      // Rollback to snapshot on any error
      this.users = snapshot.users;
      this.wallets = snapshot.wallets;
      this.transactions = snapshot.transactions;
      this.merchants = snapshot.merchants;
      this.saved_contacts = snapshot.saved_contacts;
      this.idCounter = snapshot.idCounter;
      throw error;
    }
  }

  // --- User Operations ---
  async findUserByEmail(email) {
    const user = this.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    return user ? { ...user } : null;
  }

  async findUserById(id) {
    const user = this.users.find((u) => Number(u.id) === Number(id));
    return user ? { ...user } : null;
  }

  async createUser({ name, email, password_hash, pin_hash = null }) {
    const existing = await this.findUserByEmail(email);
    if (existing) {
      const err = new Error('Duplicate entry for user email');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }

    const user = {
      id: this.idCounter.user++,
      name,
      email: email.toLowerCase(),
      password_hash,
      pin_hash: pin_hash || null,
      pin_attempts: 0,
      pin_locked_until: null,
      created_at: new Date().toISOString(),
    };
    this.users.push(user);
    return { ...user };
  }

  async updateUser(userId, fields) {
    const user = this.users.find((u) => Number(u.id) === Number(userId));
    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }
    Object.assign(user, fields);
    return { ...user };
  }

  // --- Wallet Operations ---
  async findWalletByUserId(userId) {
    const wallet = this.wallets.find((w) => Number(w.user_id) === Number(userId));
    return wallet ? { ...wallet } : null;
  }

  async findWalletById(id) {
    const wallet = this.wallets.find((w) => Number(w.id) === Number(id));
    return wallet ? { ...wallet } : null;
  }

  async findWalletByNumber(walletNumber) {
    const wallet = this.wallets.find((w) => String(w.wallet_number) === String(walletNumber));
    return wallet ? { ...wallet } : null;
  }

  async findWalletWithOwnerByNumber(walletNumber) {
    const wallet = await this.findWalletByNumber(walletNumber);
    if (!wallet) return null;
    const user = await this.findUserById(wallet.user_id);
    return {
      ...wallet,
      owner_name: user ? user.name : 'Pengguna',
    };
  }

  async createWallet({ user_id, wallet_number, balance = 0 }) {
    const existingNum = await this.findWalletByNumber(wallet_number);
    if (existingNum) {
      const err = new Error('Duplicate wallet number');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }

    const wallet = {
      id: this.idCounter.wallet++,
      user_id: Number(user_id),
      wallet_number: String(wallet_number),
      balance: Number(balance),
      created_at: new Date().toISOString(),
    };
    this.wallets.push(wallet);
    return { ...wallet };
  }

  async updateBalance(walletId, newBalance) {
    const wallet = this.wallets.find((w) => Number(w.id) === Number(walletId));
    if (!wallet) {
      throw new Error(`Wallet not found: ${walletId}`);
    }
    if (newBalance < 0) {
      const err = new Error('Check constraint violated: balance >= 0');
      err.code = 'ER_CHECK_CONSTRAINT_VIOLATED';
      throw err;
    }
    wallet.balance = Number(newBalance);
    return { ...wallet };
  }

  async lockWalletsForUpdate(walletIds) {
    // Sort wallet IDs in ascending order to prevent deadlocks
    const sortedIds = [...walletIds].map(Number).sort((a, b) => a - b);
    const lockedWallets = [];

    for (const id of sortedIds) {
      const wallet = this.wallets.find((w) => Number(w.id) === id);
      if (wallet) {
        lockedWallets.push({ ...wallet });
      }
    }
    return lockedWallets;
  }

  // --- Merchant Operations ---
  async createMerchant({ merchant_code, name, wallet_id, is_active = true }) {
    const existing = this.merchants.find(
      (m) => m.merchant_code.toUpperCase() === String(merchant_code).toUpperCase()
    );
    if (existing) {
      const err = new Error('Duplicate merchant code');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }

    const merchant = {
      id: this.idCounter.merchant++,
      merchant_code,
      name,
      wallet_id: Number(wallet_id),
      is_active: Boolean(is_active),
      created_at: new Date().toISOString(),
    };
    this.merchants.push(merchant);
    return { ...merchant };
  }

  async findMerchantByCode(merchantCode) {
    const merchant = this.merchants.find(
      (m) => m.merchant_code.toUpperCase() === String(merchantCode).toUpperCase()
    );
    return merchant ? { ...merchant } : null;
  }

  async findMerchantByWalletId(walletId) {
    const merchant = this.merchants.find((m) => Number(m.wallet_id) === Number(walletId));
    return merchant ? { ...merchant } : null;
  }

  async getActiveMerchants() {
    return this.merchants
      .filter((m) => m.is_active)
      .map(({ id, merchant_code, name }) => ({ id, merchant_code, name }));
  }

  // --- Saved Contacts Operations ---
  async createSavedContact({ user_id, wallet_number, alias }) {
    const existing = this.saved_contacts.find(
      (c) => Number(c.user_id) === Number(user_id) && c.wallet_number === String(wallet_number)
    );
    if (existing) {
      const err = new Error('Duplicate entry for contact');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }

    const contact = {
      id: this.idCounter.saved_contact++,
      user_id: Number(user_id),
      wallet_number: String(wallet_number),
      alias,
      created_at: new Date().toISOString(),
    };
    this.saved_contacts.push(contact);
    return { ...contact };
  }

  async findSavedContactsByUserId(userId) {
    return this.saved_contacts
      .filter((c) => Number(c.user_id) === Number(userId))
      .map((c) => ({ ...c }));
  }

  async findSavedContact(userId, walletNumber) {
    const contact = this.saved_contacts.find(
      (c) => Number(c.user_id) === Number(userId) && c.wallet_number === String(walletNumber)
    );
    return contact ? { ...contact } : null;
  }

  async findSavedContactById(id) {
    const contact = this.saved_contacts.find((c) => Number(c.id) === Number(id));
    return contact ? { ...contact } : null;
  }

  async deleteSavedContact(id, userId) {
    const index = this.saved_contacts.findIndex(
      (c) => Number(c.id) === Number(id) && Number(c.user_id) === Number(userId)
    );
    if (index === -1) return false;
    this.saved_contacts.splice(index, 1);
    return true;
  }

  // --- Transaction / Ledger Operations ---
  async createTransaction({
    wallet_id,
    type,
    amount,
    balance_before,
    balance_after,
    counterparty_wallet_id = null,
    reference_id,
    idempotency_key = null,
    description = null,
    created_at = new Date().toISOString(),
  }) {
    // Unique index check: (wallet_id, idempotency_key) if idempotency_key is present
    if (idempotency_key) {
      const existing = this.transactions.find(
        (t) => Number(t.wallet_id) === Number(wallet_id) && t.idempotency_key === idempotency_key
      );
      if (existing) {
        const err = new Error('Duplicate entry for idempotency key');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
    }

    const trx = {
      id: this.idCounter.transaction++,
      wallet_id: Number(wallet_id),
      type,
      amount: Number(amount),
      balance_before: Number(balance_before),
      balance_after: Number(balance_after),
      counterparty_wallet_id: counterparty_wallet_id ? Number(counterparty_wallet_id) : null,
      reference_id,
      idempotency_key: idempotency_key || null,
      description: description || null,
      created_at,
    };
    this.transactions.push(trx);
    return { ...trx };
  }

  async findTransactionById(id) {
    const trx = this.transactions.find((t) => Number(t.id) === Number(id));
    return trx ? { ...trx } : null;
  }

  async findTransactionByIdempotencyKey(walletId, idempotencyKey) {
    if (!idempotencyKey) return null;
    const trx = this.transactions.find(
      (t) => Number(t.wallet_id) === Number(walletId) && t.idempotency_key === idempotencyKey
    );
    return trx ? { ...trx } : null;
  }

  _filterTransactions(walletId, { type, from, to, q } = {}) {
    return this.transactions.filter((t) => {
      if (Number(t.wallet_id) !== Number(walletId)) return false;
      if (type && t.type !== type) return false;

      if (from) {
        const fromTime = new Date(from).getTime();
        const trxTime = new Date(t.created_at).getTime();
        if (trxTime < fromTime) return false;
      }

      if (to) {
        const toTime = new Date(to).getTime();
        const trxTime = new Date(t.created_at).getTime();
        if (trxTime > toTime) return false;
      }

      if (q) {
        const desc = (t.description || '').toLowerCase();
        if (!desc.includes(q.toLowerCase())) return false;
      }

      return true;
    });
  }

  async findTransactionsByWalletId(
    walletId,
    { limit = 10, offset = 0, type, from, to, q, all = false } = {}
  ) {
    const filtered = this._filterTransactions(walletId, { type, from, to, q });
    const sorted = filtered.sort((a, b) => {
      const timeDiff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return timeDiff !== 0 ? timeDiff : b.id - a.id;
    });

    if (all) {
      return sorted.map((t) => ({ ...t }));
    }

    return sorted.slice(offset, offset + limit).map((t) => ({ ...t }));
  }

  async countTransactionsByWalletId(walletId, filters = {}) {
    return this._filterTransactions(walletId, filters).length;
  }

  async getDailyTransferOutTotal(walletId, startOfDay, endOfDay) {
    const startTime = new Date(startOfDay).getTime();
    const endTime = new Date(endOfDay).getTime();

    const total = this.transactions
      .filter((t) => {
        if (Number(t.wallet_id) !== Number(walletId)) return false;
        if (t.type !== 'TRANSFER_OUT') return false;
        const trxTime = new Date(t.created_at).getTime();
        return trxTime >= startTime && trxTime <= endTime;
      })
      .reduce((sum, t) => sum + Number(t.amount), 0);

    return total;
  }
}

module.exports = InMemoryWalletRepository;
