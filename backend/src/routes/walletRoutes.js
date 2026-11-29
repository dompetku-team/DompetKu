const express = require('express');
const { authenticate } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { generateTransactionsCsv } = require('../utils/csv');

function createWalletRouter(walletService) {
  const router = express.Router();

  // All wallet routes require JWT authentication
  router.use(authenticate);

  // Helper middleware to enforce Idempotency-Key header
  const requireIdempotencyKey = (req, res, next) => {
    const key = req.headers['idempotency-key'];
    if (!key || typeof key !== 'string' || !key.trim()) {
      return next(
        new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Header Idempotency-Key wajib disertakan')
      );
    }
    req.idempotencyKey = key.trim();
    next();
  };

  // GET /api/wallet/balance
  router.get('/balance', async (req, res, next) => {
    try {
      const result = await walletService.getBalance(req.user.userId);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/limit
  router.get('/limit', async (req, res, next) => {
    try {
      const result = await walletService.getDailyLimit(req.user.userId);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/summary?days=7
  router.get('/summary', async (req, res, next) => {
    try {
      const result = await walletService.getSummary(req.user.userId, req.query.days);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/lookup/:wallet_number
  router.get('/lookup/:wallet_number', async (req, res, next) => {
    try {
      const result = await walletService.lookupWallet(req.params.wallet_number);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/wallet/topup
  router.post('/topup', requireIdempotencyKey, async (req, res, next) => {
    try {
      const { amount } = req.body;
      const result = await walletService.topup({
        userId: req.user.userId,
        amount,
        idempotencyKey: req.idempotencyKey,
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/wallet/transfer
  router.post('/transfer', requireIdempotencyKey, async (req, res, next) => {
    try {
      const { to_wallet_number, toWalletNumber, amount, pin, description } = req.body;
      const destination = to_wallet_number || toWalletNumber;

      if (!destination) {
        throw new AppError(400, 'VALIDATION_ERROR', 'to_wallet_number wajib diisi');
      }

      const result = await walletService.transfer({
        userId: req.user.userId,
        toWalletNumber: destination,
        amount,
        pin,
        idempotencyKey: req.idempotencyKey,
        description,
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/wallet/pay
  router.post('/pay', requireIdempotencyKey, async (req, res, next) => {
    try {
      const { merchant_code, amount, pin, note } = req.body;
      if (!merchant_code) {
        throw new AppError(400, 'VALIDATION_ERROR', 'merchant_code wajib diisi');
      }

      const result = await walletService.payMerchant({
        userId: req.user.userId,
        merchantCode: merchant_code,
        amount,
        pin,
        note,
        idempotencyKey: req.idempotencyKey,
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/transactions/export.csv
  // (MUST be declared before /transactions/:id)
  router.get('/transactions/export.csv', async (req, res, next) => {
    try {
      const { type, from, to, q } = req.query;
      const result = await walletService.getTransactions({
        userId: req.user.userId,
        type,
        from,
        to,
        q,
        all: true,
      });

      const csvData = generateTransactionsCsv(result.data);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
      return res.status(200).send(csvData);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/transactions/:id
  router.get('/transactions/:id', async (req, res, next) => {
    try {
      const result = await walletService.getTransactionDetail(
        req.user.userId,
        req.params.id
      );
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/wallet/transactions?page=&limit=&type=&from=&to=&q=
  router.get('/transactions', async (req, res, next) => {
    try {
      const { page, limit, type, from, to, q } = req.query;
      const result = await walletService.getTransactions({
        userId: req.user.userId,
        page,
        limit,
        type,
        from,
        to,
        q,
      });
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createWalletRouter;
