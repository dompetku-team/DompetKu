const bcrypt = require('bcryptjs');
const config = require('../config/env');

const BCRYPT_SALT_ROUNDS = config.isTest || process.env.NODE_ENV === 'test' ? 4 : 10;

async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

async function comparePassword(password, hash) {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

async function hashPin(pin) {
  return bcrypt.hash(pin, BCRYPT_SALT_ROUNDS);
}

async function comparePin(pin, hash) {
  if (!hash) return false;
  return bcrypt.compare(pin, hash);
}

module.exports = {
  BCRYPT_SALT_ROUNDS,
  hashPassword,
  comparePassword,
  hashPin,
  comparePin,
};
