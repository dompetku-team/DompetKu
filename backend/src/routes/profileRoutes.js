const express = require('express');
const { authenticate } = require('../middleware/auth');

function createProfileRouter(authService) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const profile = await authService.getProfile(req.user.userId);
      return res.status(200).json(profile);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/', async (req, res, next) => {
    try {
      const updated = await authService.updateProfile(req.user.userId, req.body);
      return res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.post('/password', async (req, res, next) => {
    try {
      const result = await authService.changePassword(req.user.userId, req.body);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createProfileRouter;
