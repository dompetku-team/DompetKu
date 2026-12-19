const express = require('express');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const config = require('./config/env');
const { MySqlWalletRepository } = require('./repositories');
const AuthService = require('./services/authService');
const WalletService = require('./services/walletService');
const ContactService = require('./services/contactService');
const HealthService = require('./services/healthService');

const createHealthRouter = require('./routes/healthRoutes');
const createAuthRouter = require('./routes/authRoutes');
const createWalletRouter = require('./routes/walletRoutes');
const createMerchantRouter = require('./routes/merchantRoutes');
const createContactRouter = require('./routes/contactRoutes');
const createProfileRouter = require('./routes/profileRoutes');
const { errorHandler, AppError } = require('./middleware/errorHandler');
const { authLimiter } = require('./middleware/rateLimiter');

function createApp({
  walletRepo,
  trustProxy = config.trustProxy,
  authLimiter: configuredAuthLimiter = authLimiter,
} = {}) {
  const repository = walletRepo || new MySqlWalletRepository();

  const authService = new AuthService(repository);
  const walletService = new WalletService(repository, authService);
  const contactService = new ContactService(repository);
  const healthService = new HealthService(repository);

  const app = express();

  if (trustProxy !== false) {
    app.set('trust proxy', trustProxy);
  }

  // Security and utilities middleware
  app.use(
    helmet({
      hsts: config.forceHttps ? undefined : false,
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "upgrade-insecure-requests": null,
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        },
      },
    })
  );
  app.use(cors()); // Default same-origin / permissive for dev

  if (!config.isTest && config.nodeEnv !== 'test') {
    app.use(morgan('combined'));
  }

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Expose services and repository on app.locals for tests if needed
  app.locals.walletRepo = repository;
  app.locals.authService = authService;
  app.locals.walletService = walletService;
  app.locals.contactService = contactService;
  app.locals.healthService = healthService;

  // Mount API & Health routes
  app.use('/', createHealthRouter(healthService));
  app.use('/api/auth', createAuthRouter(authService, configuredAuthLimiter));
  app.use('/api/me', createProfileRouter(authService));
  app.use('/api/wallet', createWalletRouter(walletService));
  app.use('/api/merchants', createMerchantRouter(walletService));
  app.use('/api/contacts', createContactRouter(contactService));

  // Serve static files from backend/public with fallback for SPA non-/api routes
  const publicDir = path.join(__dirname, '../public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path === '/health') {
        return next();
      }
      const indexPath = path.join(publicDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
      next();
    });
  }

  // Catch 404 for unhandled API routes
  app.use('/api/*', (req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', `Route ${req.originalUrl} tidak ditemukan`));
  });

  // Centralized Error Handling Middleware
  app.use(errorHandler);

  return app;
}

// Default export app instance (lazy created or pre-created for direct server/tests)
const defaultApp = createApp();
defaultApp.createApp = createApp;

module.exports = defaultApp;
module.exports.createApp = createApp;
