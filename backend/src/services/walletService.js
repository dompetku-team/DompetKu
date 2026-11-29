const { v4: uuidv4 } = require('uuid');
const { AppError } = require('../middleware/errorHandler');
const {
  getJakartaDateRange,
  getJakartaDateString,
  parseJakartaDate,
  getLastNDaysJakarta,
} = require('../utils/date');
const { maskName } = require('../utils/masking');

const DAILY_TRANSFER_LIMIT = 2000000; // Rp2.000.000

class WalletService {
  constructor(walletRepo, authService = null) {
    this.walletRepo = walletRepo;
    this.authService = authService;
  }

  setAuthService(authService) {
    this.authService = authService;
  }

  validateAmount(amount) {
    const num = Number(amount);
    if (!Number.isInteger(num) || num < 1000) {
      throw new AppError(
        422,
        'INVALID_AMOUNT',
        'Nominal minimal Rp1.000 dan harus berupa bilangan bulat positif'
      );
    }
    return num;
  }

  async getBalance(userId) {
    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    return {
      wallet_id: wallet.id,
      wallet_number: wallet.wallet_number,
      balance: Number(wallet.balance),
    };
  }

  async topup({ userId, amount, idempotencyKey }) {
    if (!idempotencyKey) {
      throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Header Idempotency-Key diperlukan');
    }

    const validatedAmount = this.validateAmount(amount);

    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    // Check Idempotency
    const existingTx = await this.walletRepo.findTransactionByIdempotencyKey(
      wallet.id,
      idempotencyKey
    );
    if (existingTx) {
      return {
        idempotent_replay: true,
        transaction: existingTx,
        balance: Number(wallet.balance),
      };
    }

    try {
      return await this.walletRepo.transaction(async (trx) => {
        // Re-fetch / lock wallet to ensure latest balance
        const currentWallet = await trx.findWalletById(wallet.id);
        const balanceBefore = Number(currentWallet.balance);
        const balanceAfter = balanceBefore + validatedAmount;

        await trx.updateBalance(currentWallet.id, balanceAfter);

        const referenceId = uuidv4();
        const transaction = await trx.createTransaction({
          wallet_id: currentWallet.id,
          type: 'TOPUP',
          amount: validatedAmount,
          balance_before: balanceBefore,
          balance_after: balanceAfter,
          reference_id: referenceId,
          idempotency_key: idempotencyKey,
          description: 'Top-up saldo DompetKu',
        });

        return {
          idempotent_replay: false,
          transaction,
          balance: balanceAfter,
        };
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        const recheckTx = await this.walletRepo.findTransactionByIdempotencyKey(
          wallet.id,
          idempotencyKey
        );
        if (recheckTx) {
          const freshWallet = await this.walletRepo.findWalletById(wallet.id);
          return {
            idempotent_replay: true,
            transaction: recheckTx,
            balance: Number(freshWallet.balance),
          };
        }
      }
      throw err;
    }
  }

  async transfer({
    userId,
    toWalletNumber,
    amount,
    pin,
    idempotencyKey,
    description = null,
    _simulateCreditFailure = false, // Testing hook for atomic rollback simulation
  }) {
    // 1. PIN verification MUST happen BEFORE any balance check or idempotency key check
    const sender = await this.walletRepo.findUserById(userId);
    if (!sender) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    if (this.authService) {
      await this.authService.verifyPin(sender, pin);
    }

    if (!idempotencyKey) {
      throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Header Idempotency-Key diperlukan');
    }

    const validatedAmount = this.validateAmount(amount);

    const senderWallet = await this.walletRepo.findWalletByUserId(userId);
    if (!senderWallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet pengirim tidak ditemukan');
    }

    // Check Idempotency Key
    const existingTx = await this.walletRepo.findTransactionByIdempotencyKey(
      senderWallet.id,
      idempotencyKey
    );
    if (existingTx) {
      return {
        idempotent_replay: true,
        transaction: existingTx,
        balance: Number(senderWallet.balance),
      };
    }

    // Check self-transfer rule
    if (String(senderWallet.wallet_number) === String(toWalletNumber)) {
      throw new AppError(422, 'SELF_TRANSFER', 'Tidak dapat melakukan transfer ke dompet sendiri');
    }

    // Check recipient wallet exists
    const recipientWallet = await this.walletRepo.findWalletByNumber(toWalletNumber);
    if (!recipientWallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tujuan tidak ditemukan');
    }

    // Check daily transfer limit (Asia/Jakarta timezone)
    const { startOfDay, endOfDay } = getJakartaDateRange();
    const dailyTransferOutTotal = await this.walletRepo.getDailyTransferOutTotal(
      senderWallet.id,
      startOfDay,
      endOfDay
    );

    if (dailyTransferOutTotal + validatedAmount > DAILY_TRANSFER_LIMIT) {
      throw new AppError(
        422,
        'DAILY_LIMIT_EXCEEDED',
        `Batas transfer keluar harian Rp${DAILY_TRANSFER_LIMIT.toLocaleString('id-ID')} terlampaui`
      );
    }

    // Check sender balance
    if (Number(senderWallet.balance) < validatedAmount) {
      throw new AppError(422, 'INSUFFICIENT_BALANCE', 'Saldo tidak mencukupi');
    }

    // Execute ATOMIC transfer inside a database transaction
    try {
      return await this.walletRepo.transaction(async (trx) => {
        // Lock both wallets in ascending order of ID to prevent deadlock
        const lockedWallets = await trx.lockWalletsForUpdate([
          senderWallet.id,
          recipientWallet.id,
        ]);

        const freshSender = lockedWallets.find((w) => Number(w.id) === Number(senderWallet.id));
        const freshRecipient = lockedWallets.find((w) => Number(w.id) === Number(recipientWallet.id));

        if (!freshSender || !freshRecipient) {
          throw new AppError(404, 'WALLET_NOT_FOUND', 'Salah satu dompet tidak ditemukan saat transaksi');
        }

        // Re-check daily transfer limit under lock to prevent concurrent limit race conditions
        const lockedDailyTransferOut = await trx.getDailyTransferOutTotal(
          freshSender.id,
          startOfDay,
          endOfDay
        );
        if (lockedDailyTransferOut + validatedAmount > DAILY_TRANSFER_LIMIT) {
          throw new AppError(
            422,
            'DAILY_LIMIT_EXCEEDED',
            `Batas transfer keluar harian Rp${DAILY_TRANSFER_LIMIT.toLocaleString('id-ID')} terlampaui`
          );
        }

        if (Number(freshSender.balance) < validatedAmount) {
          throw new AppError(422, 'INSUFFICIENT_BALANCE', 'Saldo tidak mencukupi');
        }

        const senderBalanceBefore = Number(freshSender.balance);
        const senderBalanceAfter = senderBalanceBefore - validatedAmount;

        const recipientBalanceBefore = Number(freshRecipient.balance);
        const recipientBalanceAfter = recipientBalanceBefore + validatedAmount;

        // 1. Debit sender wallet
        await trx.updateBalance(freshSender.id, senderBalanceAfter);

        // Testing simulation hook: simulate credit failure after debiting sender
        if (_simulateCreditFailure) {
          throw new Error('Simulated atomic credit failure for test');
        }

        // 2. Credit recipient wallet
        await trx.updateBalance(freshRecipient.id, recipientBalanceAfter);

        const referenceId = uuidv4();

        // 3. Ledger entry: TRANSFER_OUT for sender
        const senderTx = await trx.createTransaction({
          wallet_id: freshSender.id,
          type: 'TRANSFER_OUT',
          amount: validatedAmount,
          balance_before: senderBalanceBefore,
          balance_after: senderBalanceAfter,
          counterparty_wallet_id: freshRecipient.id,
          reference_id: referenceId,
          idempotency_key: idempotencyKey,
          description: description || 'Transfer ke ' + freshRecipient.wallet_number,
        });

        // 4. Ledger entry: TRANSFER_IN for recipient
        await trx.createTransaction({
          wallet_id: freshRecipient.id,
          type: 'TRANSFER_IN',
          amount: validatedAmount,
          balance_before: recipientBalanceBefore,
          balance_after: recipientBalanceAfter,
          counterparty_wallet_id: freshSender.id,
          reference_id: referenceId,
          idempotency_key: null,
          description: description || 'Transfer dari ' + freshSender.wallet_number,
        });

        return {
          idempotent_replay: false,
          transaction: senderTx,
          balance: senderBalanceAfter,
        };
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        const recheckTx = await this.walletRepo.findTransactionByIdempotencyKey(
          senderWallet.id,
          idempotencyKey
        );
        if (recheckTx) {
          const freshWallet = await this.walletRepo.findWalletById(senderWallet.id);
          return {
            idempotent_replay: true,
            transaction: recheckTx,
            balance: Number(freshWallet.balance),
          };
        }
      }
      throw err;
    }
  }

  // --- Merchant Payment ---
  async payMerchant({
    userId,
    merchantCode,
    amount,
    pin,
    note = null,
    idempotencyKey,
    _simulateCreditFailure = false,
  }) {
    // 1. PIN verification MUST happen BEFORE balance/idempotency checks
    const buyer = await this.walletRepo.findUserById(userId);
    if (!buyer) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    if (this.authService) {
      await this.authService.verifyPin(buyer, pin);
    }

    if (!idempotencyKey) {
      throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Header Idempotency-Key diperlukan');
    }

    const validatedAmount = this.validateAmount(amount);

    const buyerWallet = await this.walletRepo.findWalletByUserId(userId);
    if (!buyerWallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet pembeli tidak ditemukan');
    }

    // Check Idempotency Key
    const existingTx = await this.walletRepo.findTransactionByIdempotencyKey(
      buyerWallet.id,
      idempotencyKey
    );
    if (existingTx) {
      return {
        idempotent_replay: true,
        transaction: existingTx,
        balance: Number(buyerWallet.balance),
      };
    }

    // Merchant lookup
    const merchant = await this.walletRepo.findMerchantByCode(merchantCode);
    if (!merchant || !merchant.is_active) {
      throw new AppError(404, 'MERCHANT_NOT_FOUND', 'Merchant tidak ditemukan atau sedang tidak aktif');
    }

    // Prevent paying own merchant
    if (Number(buyerWallet.id) === Number(merchant.wallet_id)) {
      throw new AppError(422, 'SELF_PAYMENT', 'Tidak dapat membayar ke merchant milik sendiri');
    }

    const merchantWallet = await this.walletRepo.findWalletById(merchant.wallet_id);
    if (!merchantWallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet merchant tidak ditemukan');
    }

    // Check balance (Note: Pembayaran TIDAK dihitung ke limit transfer harian!)
    if (Number(buyerWallet.balance) < validatedAmount) {
      throw new AppError(422, 'INSUFFICIENT_BALANCE', 'Saldo tidak mencukupi');
    }

    // ATOMIC payment in transaction
    try {
      return await this.walletRepo.transaction(async (trx) => {
        const lockedWallets = await trx.lockWalletsForUpdate([
          buyerWallet.id,
          merchantWallet.id,
        ]);

        const freshBuyer = lockedWallets.find((w) => Number(w.id) === Number(buyerWallet.id));
        const freshMerchant = lockedWallets.find((w) => Number(w.id) === Number(merchantWallet.id));

        if (Number(freshBuyer.balance) < validatedAmount) {
          throw new AppError(422, 'INSUFFICIENT_BALANCE', 'Saldo tidak mencukupi');
        }

        const buyerBefore = Number(freshBuyer.balance);
        const buyerAfter = buyerBefore - validatedAmount;

        const merchantBefore = Number(freshMerchant.balance);
        const merchantAfter = merchantBefore + validatedAmount;

        // 1. Debit buyer
        await trx.updateBalance(freshBuyer.id, buyerAfter);

        // Simulation hook for atomic test
        if (_simulateCreditFailure) {
          throw new Error('Simulated atomic merchant credit failure for test');
        }

        // 2. Credit merchant
        await trx.updateBalance(freshMerchant.id, merchantAfter);

        const referenceId = uuidv4();

        // 3. Buyer ledger: PAYMENT
        const buyerTx = await trx.createTransaction({
          wallet_id: freshBuyer.id,
          type: 'PAYMENT',
          amount: validatedAmount,
          balance_before: buyerBefore,
          balance_after: buyerAfter,
          counterparty_wallet_id: freshMerchant.id,
          reference_id: referenceId,
          idempotency_key: idempotencyKey,
          description: note || `Pembayaran ke ${merchant.name}`,
        });

        // 4. Merchant ledger: PAYMENT_IN
        await trx.createTransaction({
          wallet_id: freshMerchant.id,
          type: 'PAYMENT_IN',
          amount: validatedAmount,
          balance_before: merchantBefore,
          balance_after: merchantAfter,
          counterparty_wallet_id: freshBuyer.id,
          reference_id: referenceId,
          idempotency_key: null,
          description: note || `Pembayaran dari ${freshBuyer.wallet_number}`,
        });

        return {
          idempotent_replay: false,
          transaction: buyerTx,
          balance: buyerAfter,
        };
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        const recheckTx = await this.walletRepo.findTransactionByIdempotencyKey(
          buyerWallet.id,
          idempotencyKey
        );
        if (recheckTx) {
          const freshWallet = await this.walletRepo.findWalletById(buyerWallet.id);
          return {
            idempotent_replay: true,
            transaction: recheckTx,
            balance: Number(freshWallet.balance),
          };
        }
      }
      throw err;
    }
  }

  async getMerchants() {
    return await this.walletRepo.getActiveMerchants();
  }

  // --- Daily Limit & Summary ---
  async getDailyLimit(userId) {
    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    const { startOfDay, endOfDay } = getJakartaDateRange();
    const usedToday = await this.walletRepo.getDailyTransferOutTotal(
      wallet.id,
      startOfDay,
      endOfDay
    );

    const remaining = Math.max(0, DAILY_TRANSFER_LIMIT - usedToday);
    return {
      daily_limit: DAILY_TRANSFER_LIMIT,
      used_today: usedToday,
      transfer_out_today: usedToday,
      remaining_today: remaining,
      remaining_limit: remaining,
      date: getJakartaDateString(),
    };
  }

  async getSummary(userId, daysParam) {
    const days = parseInt(daysParam, 10);
    if (days !== 7 && days !== 30) {
      throw new AppError(400, 'INVALID_DAYS', 'Parameter days harus bernilai 7 atau 30');
    }

    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    const dateList = getLastNDaysJakarta(days);
    const startDate = parseJakartaDate(dateList[0], false).toISOString();
    const endDate = parseJakartaDate(dateList[dateList.length - 1], true).toISOString();

    const transactions = await this.walletRepo.findTransactionsByWalletId(wallet.id, {
      from: startDate,
      to: endDate,
      all: true,
    });

    // Map each day with zero initial income and expense
    const dailyMap = {};
    for (const d of dateList) {
      dailyMap[d] = { date: d, income: 0, expense: 0 };
    }

    let totalIncome = 0;
    let totalExpense = 0;
    const expenseList = [];

    for (const t of transactions) {
      const dateStr = getJakartaDateString(new Date(t.created_at));
      const amount = Number(t.amount);

      if (['TOPUP', 'TRANSFER_IN', 'PAYMENT_IN'].includes(t.type)) {
        totalIncome += amount;
        if (dailyMap[dateStr]) {
          dailyMap[dateStr].income += amount;
        }
      } else if (['TRANSFER_OUT', 'PAYMENT'].includes(t.type)) {
        totalExpense += amount;
        expenseList.push(t);
        if (dailyMap[dateStr]) {
          dailyMap[dateStr].expense += amount;
        }
      }
    }

    // Top 3 expenses sorted by amount descending
    expenseList.sort((a, b) => b.amount - a.amount);
    const topExpenses = expenseList.slice(0, 3).map((t) => ({ ...t }));

    const netChange = totalIncome - totalExpense;
    const dailyBreakdown = dateList.map((d) => ({
      date: d,
      income: dailyMap[d].income,
      expense: dailyMap[d].expense,
      inflow: dailyMap[d].income,
      outflow: dailyMap[d].expense,
      net: dailyMap[d].income - dailyMap[d].expense,
    }));

    return {
      period_days: days,
      date_from: dateList[0],
      date_to: dateList[dateList.length - 1],
      total_income: totalIncome,
      total_expense: totalExpense,
      total_inflow: totalIncome,
      total_outflow: totalExpense,
      net_change: netChange,
      daily: dailyBreakdown,
      daily_breakdown: dailyBreakdown,
      top_expenses: topExpenses,
    };
  }

  // --- Lookup & Transaction Details ---
  async lookupWallet(walletNumber) {
    const wallet = await this.walletRepo.findWalletWithOwnerByNumber(walletNumber);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Nomor dompet tidak ditemukan');
    }

    const masked = maskName(wallet.owner_name);
    return {
      wallet_number: wallet.wallet_number,
      name_masked: masked,
      owner_name_masked: masked,
    };
  }

  async getTransactionDetail(userId, transactionId) {
    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    const tx = await this.walletRepo.findTransactionById(transactionId);
    if (!tx || Number(tx.wallet_id) !== Number(wallet.id)) {
      throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaksi tidak ditemukan');
    }

    let counterpartyNameMasked = null;
    let merchantName = null;

    if (tx.counterparty_wallet_id) {
      const cpWallet = await this.walletRepo.findWalletById(tx.counterparty_wallet_id);
      if (cpWallet) {
        const cpUser = await this.walletRepo.findUserById(cpWallet.user_id);
        if (cpUser) {
          counterpartyNameMasked = maskName(cpUser.name);
        }
      }
    }

    if (tx.type === 'PAYMENT' || tx.type === 'PAYMENT_IN') {
      const merchantWalletId = tx.type === 'PAYMENT' ? tx.counterparty_wallet_id : tx.wallet_id;
      const merchant = await this.walletRepo.findMerchantByWalletId(merchantWalletId);
      if (merchant) {
        merchantName = merchant.name;
      }
    }

    return {
      ...tx,
      counterparty_name_masked: counterpartyNameMasked,
      merchant_name: merchantName,
    };
  }

  async getTransactions({
    userId,
    page = 1,
    limit = 10,
    type,
    from,
    to,
    q,
    all = false,
  }) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const wallet = await this.walletRepo.findWalletByUserId(userId);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet tidak ditemukan');
    }

    const filterObj = {
      type: type || undefined,
      from: from ? parseJakartaDate(from, false)?.toISOString() : undefined,
      to: to ? parseJakartaDate(to, true)?.toISOString() : undefined,
      q: q || undefined,
    };

    const [transactions, total] = await Promise.all([
      this.walletRepo.findTransactionsByWalletId(wallet.id, {
        limit: limitNum,
        offset,
        all,
        ...filterObj,
      }),
      this.walletRepo.countTransactionsByWalletId(wallet.id, filterObj),
    ]);

    return {
      data: transactions,
      transactions, // kept for backwards compatibility
      page: pageNum,
      limit: limitNum,
      total,
      total_pages: Math.ceil(total / limitNum),
    };
  }
}

module.exports = WalletService;
