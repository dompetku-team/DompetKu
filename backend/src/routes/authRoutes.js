const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi'),
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

function createAuthRouter(authService, limiter = authLimiter) {
  const router = express.Router();

  // Rate limit all /api/auth routes
  router.use(limiter);

  router.post('/register', validate(registerSchema), async (req, res, next) => {
    try {
      const result = await authService.register(req.body);
      return res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', validate(loginSchema), async (req, res, next) => {
    try {
      const result = await authService.login(req.body);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/pin', authenticate, async (req, res, next) => {
    try {
      const { pin, old_pin } = req.body;
      const result = await authService.setPin({
        userId: req.user.userId,
        pin,
        old_pin,
      });
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createAuthRouter;
