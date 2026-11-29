const express = require('express');

function createHealthRouter(healthService) {
  const router = express.Router();

  router.get('/health', async (req, res, next) => {
    try {
      const result = await healthService.check();
      return res.status(result.statusCode).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createHealthRouter;
