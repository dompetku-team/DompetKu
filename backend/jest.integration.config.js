process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '3307';
process.env.DB_USER = process.env.DB_USER || 'itest';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'itestpass';
process.env.DB_NAME = process.env.DB_NAME || 'dompetku_itest';

module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests-integration/**/*.test.js'],
  testTimeout: 30000,
  verbose: true,
};
