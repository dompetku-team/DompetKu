class HealthService {
  constructor(walletRepo) {
    this.walletRepo = walletRepo;
  }

  async check() {
    try {
      await this.walletRepo.checkHealth();
      return {
        statusCode: 200,
        body: {
          status: 'ok',
          database: 'connected',
          uptime: process.uptime(),
        },
      };
    } catch (err) {
      return {
        statusCode: 503,
        body: {
          status: 'error',
          database: 'disconnected',
        },
      };
    }
  }
}

module.exports = HealthService;
