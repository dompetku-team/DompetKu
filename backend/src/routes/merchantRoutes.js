const express = require('express');
const { authenticate } = require('../middleware/auth');

function createMerchantRouter(walletService) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const merchants = await walletService.getMerchants();
      return res.status(200).json(merchants);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createMerchantRouter;
