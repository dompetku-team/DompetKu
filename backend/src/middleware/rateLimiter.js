const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const authLimiter =
  config.isTest || process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 60 * 1000, // 1 minute
        max: 20,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Terlalu banyak permintaan autentikasi. Silakan coba lagi nanti.',
          },
        },
      });

module.exports = {
  authLimiter,
};
