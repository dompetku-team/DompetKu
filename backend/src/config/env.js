const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function parseTrustProxy(value) {
  const normalized = value && value.trim();
  if (!normalized || normalized.toLowerCase() === 'false') return false;
  if (normalized.toLowerCase() === 'true') return true;
  if (/^\d+$/.test(normalized)) return Number(normalized);
  return normalized;
}

const config = {
  port: parseInt(process.env.PORT, 10) || 8000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest: process.env.NODE_ENV === 'test',
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  forceHttps: process.env.FORCE_HTTPS === 'true',
  
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dompetku_db',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'default_jwt_secret_for_dev_only',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
};

module.exports = config;
