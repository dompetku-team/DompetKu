const rateLimit = require('express-rate-limit');
const config = require('../config/env');

function createAuthLimiter({
  enabled = !(config.isTest || process.env.NODE_ENV === 'test'),
  max = 20,
} = {}) {
  return enabled
    ? rateLimit({
        windowMs: 60 * 1000, // 1 minute
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Terlalu banyak permintaan autentikasi. Silakan coba lagi nanti.',
          },
        },
      })
    : (req, res, next) => next();
}

const authLimiter = createAuthLimiter();

module.exports = {
  authLimiter,
  createAuthLimiter,
};
