const defaultKnex = require('../db/knex');

/**
 * MySQL Implementation of Wallet & Transaction Repository
 */
class MySqlWalletRepository {
  constructor(knexInstance = defaultKnex) {
    this.knex = knexInstance;
  }

  async checkHealth() {
    await Promise.race([
      this.knex.raw('SELECT 1'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timeout')), 3000)),
    ]);
    return { ok: true, database: 'connected' };
  }

  // --- Transaction Runner ---
  async transaction(callback) {
    return await this.knex.transaction(async (trx) => {
      const trxRepo = new MySqlWalletRepository(trx);
      return await callback(trxRepo);
    });
  }

  // --- User Operations ---
  async findUserByEmail(email) {
    const user = await this.knex('users').where({ email: email.toLowerCase() }).first();
    return user || null;
  }

  async findUserById(id) {
    const user = await this.knex('users').where({ id }).first();
    return user || null;
  }

  async createUser({ name, email, password_hash, pin_hash = null }) {
    const [insertedId] = await this.knex('users').insert({
      name,
      email: email.toLowerCase(),
      password_hash,
      pin_hash: pin_hash || null,
      pin_attempts: 0,
      pin_locked_until: null,
    });
    return await this.findUserById(insertedId);
  }

  async updateUser(userId, fields) {
    await this.knex('users').where({ id: userId }).update(fields);
    return await this.findUserById(userId);
  }

  // --- Wallet Operations ---
  async findWalletByUserId(userId) {
    const wallet = await this.knex('wallets').where({ user_id: userId }).first();
    if (wallet) {
      wallet.balance = Number(wallet.balance);
    }
    return wallet || null;
  }

  async findWalletById(id) {
    const wallet = await this.knex('wallets').where({ id }).first();
    if (wallet) {
      wallet.balance = Number(wallet.balance);
    }
    return wallet || null;
  }

  async findWalletByNumber(walletNumber) {
    const wallet = await this.knex('wallets').where({ wallet_number: String(walletNumber) }).first();
    if (wallet) {
      wallet.balance = Number(wallet.balance);
    }
    return wallet || null;
  }

  async findWalletWithOwnerByNumber(walletNumber) {
    const row = await this.knex('wallets')
      .join('users', 'wallets.user_id', 'users.id')
      .where('wallets.wallet_number', String(walletNumber))
      .select('wallets.*', 'users.name as owner_name')
      .first();

    if (!row) return null;
    return {
      ...row,
      balance: Number(row.balance),
    };
  }

  async createWallet({ user_id, wallet_number, balance = 0 }) {
    const [insertedId] = await this.knex('wallets').insert({
      user_id,
      wallet_number: String(wallet_number),
      balance,
    });
    return await this.findWalletById(insertedId);
  }

  async updateBalance(walletId, newBalance) {
    await this.knex('wallets')
      .where({ id: walletId })
      .update({ balance: newBalance });
    return await this.findWalletById(walletId);
  }

  /**
   * Lock wallets for atomic transfer using SELECT ... FOR UPDATE in ascending ID order
   */
  async lockWalletsForUpdate(walletIds) {
    const sortedIds = [...walletIds].map(Number).sort((a, b) => a - b);
    const wallets = await this.knex('wallets')
      .whereIn('id', sortedIds)
      .orderBy('id', 'asc')
      .forUpdate();

    return wallets.map((w) => ({
      ...w,
      balance: Number(w.balance),
    }));
  }

  // --- Merchant Operations ---
  async createMerchant({ merchant_code, name, wallet_id, is_active = true }) {
    const [insertedId] = await this.knex('merchants').insert({
      merchant_code,
      name,
      wallet_id,
      is_active,
    });
    return await this.knex('merchants').where({ id: insertedId }).first();
  }

  async findMerchantByCode(merchantCode) {
    const merchant = await this.knex('merchants')
      .where({ merchant_code: String(merchantCode).toUpperCase() })
      .first();
    return merchant || null;
  }

  async findMerchantByWalletId(walletId) {
    const merchant = await this.knex('merchants')
      .where({ wallet_id: walletId })
      .first();
    return merchant || null;
  }

  async getActiveMerchants() {
    return await this.knex('merchants')
      .where({ is_active: true })
      .select('id', 'merchant_code', 'name');
  }

  // --- Saved Contacts Operations ---
  async createSavedContact({ user_id, wallet_number, alias }) {
    const [insertedId] = await this.knex('saved_contacts').insert({
      user_id,
      wallet_number: String(wallet_number),
      alias,
    });
    return await this.knex('saved_contacts').where({ id: insertedId }).first();
  }

  async findSavedContactsByUserId(userId) {
    return await this.knex('saved_contacts').where({ user_id: userId });
  }

  async findSavedContact(userId, walletNumber) {
    const contact = await this.knex('saved_contacts')
      .where({ user_id: userId, wallet_number: String(walletNumber) })
      .first();
    return contact || null;
  }

  async findSavedContactById(id) {
    const contact = await this.knex('saved_contacts').where({ id }).first();
    return contact || null;
  }

  async deleteSavedContact(id, userId) {
    const deletedCount = await this.knex('saved_contacts')
      .where({ id, user_id: userId })
      .del();
    return deletedCount > 0;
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
  }) {
    const [insertedId] = await this.knex('transactions').insert({
      wallet_id,
      type,
      amount,
      balance_before,
      balance_after,
      counterparty_wallet_id: counterparty_wallet_id || null,
      reference_id,
      idempotency_key: idempotency_key || null,
      description: description || null,
    });

    const trx = await this.knex('transactions').where({ id: insertedId }).first();
    return {
      ...trx,
      amount: Number(trx.amount),
      balance_before: Number(trx.balance_before),
      balance_after: Number(trx.balance_after),
    };
  }

  async findTransactionById(id) {
    const trx = await this.knex('transactions').where({ id }).first();
    if (!trx) return null;
    return {
      ...trx,
      amount: Number(trx.amount),
      balance_before: Number(trx.balance_before),
      balance_after: Number(trx.balance_after),
    };
  }

  async findTransactionByIdempotencyKey(walletId, idempotencyKey) {
    if (!idempotencyKey) return null;
    const trx = await this.knex('transactions')
      .where({
        wallet_id: walletId,
        idempotency_key: idempotencyKey,
      })
      .first();

    if (!trx) return null;
    return {
      ...trx,
      amount: Number(trx.amount),
      balance_before: Number(trx.balance_before),
      balance_after: Number(trx.balance_after),
    };
  }

  _applyTransactionFilters(query, { type, from, to, q } = {}) {
    if (type) {
      query.where('type', type);
    }
    if (from) {
      query.where('created_at', '>=', from);
    }
    if (to) {
      query.where('created_at', '<=', to);
    }
    if (q) {
      query.where('description', 'like', `%${q}%`);
    }
    return query;
  }

  async findTransactionsByWalletId(
    walletId,
    { limit = 10, offset = 0, type, from, to, q, all = false } = {}
  ) {
    let query = this.knex('transactions')
      .where({ wallet_id: walletId })
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc');

    this._applyTransactionFilters(query, { type, from, to, q });

    if (!all) {
      query.limit(limit).offset(offset);
    }

    const list = await query;

    return list.map((t) => ({
      ...t,
      amount: Number(t.amount),
      balance_before: Number(t.balance_before),
      balance_after: Number(t.balance_after),
    }));
  }

  async countTransactionsByWalletId(walletId, filters = {}) {
    let query = this.knex('transactions').where({ wallet_id: walletId });
    this._applyTransactionFilters(query, filters);
    const result = await query.count('id as total').first();

    return Number(result ? result.total : 0);
  }

  async getDailyTransferOutTotal(walletId, startOfDay, endOfDay) {
    const result = await this.knex('transactions')
      .where({
        wallet_id: walletId,
        type: 'TRANSFER_OUT',
      })
      .whereBetween('created_at', [startOfDay, endOfDay])
      .sum('amount as total')
      .first();

    return Number(result && result.total ? result.total : 0);
  }
}

module.exports = MySqlWalletRepository;
