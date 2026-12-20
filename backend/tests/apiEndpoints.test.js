const request = require('supertest');
const { createApp } = require('../src/app');
const InMemoryWalletRepository = require('../src/repositories/walletRepository.memory');
const { createAuthLimiter } = require('../src/middleware/rateLimiter');

describe('API Endpoints Test Suite (Integration with In-Memory Repository)', () => {
  let app;
  let repo;

  beforeEach(() => {
    repo = new InMemoryWalletRepository();
    app = createApp({ walletRepo: repo });
  });

  // 8. GET /health mengembalikan 200 dan status database
  test('8. GET /health mengembalikan 200 dan status database saat koneksi normal', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('database', 'connected');
    expect(res.body).toHaveProperty('uptime');
    expect(typeof res.body.uptime).toBe('number');
  });

  test('GET /health mengembalikan 503 saat koneksi database gagal', async () => {
    repo.setHealthy(false);
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: 'error',
      database: 'disconnected',
    });
  });

  test('CSP default tidak memaksa upgrade ke HTTPS', async () => {
    const res = await request(app).get('/health');

    expect(res.headers['content-security-policy']).not.toMatch(/upgrade-insecure-requests/i);
    expect(res.headers).not.toHaveProperty('strict-transport-security');
  });

  test('proxy tepercaya menerima X-Forwarded-For bersama express-rate-limit', async () => {
    app = createApp({
      walletRepo: repo,
      trustProxy: 1,
      authLimiter: createAuthLimiter({ enabled: true, max: 10 }),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({ email: 'unknown@kampus.id', password: 'wrong-password' });

    expect(app.get('trust proxy')).toBe(1);
    expect(res.status).toBe(401);
    expect(res.headers).toHaveProperty('ratelimit-limit', '10');
  });

  // 9. register -> login -> balance berjalan
  test('9. register -> login -> balance alur lengkap berjalan dengan benar', async () => {
    // Step 1: Register
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Mahasiswa Kampus',
        email: 'mahasiswa@kampus.id',
        password: 'password123',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body).toHaveProperty('user');
    expect(regRes.body.user.email).toBe('mahasiswa@kampus.id');
    expect(regRes.body).toHaveProperty('wallet');
    expect(regRes.body.wallet.wallet_number).toHaveLength(10);
    expect(regRes.body.wallet.balance).toBe(0);

    // Step 2: Login
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'mahasiswa@kampus.id',
        password: 'password123',
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body).toHaveProperty('token');
    const token = loginRes.body.token;

    // Step 3: Get Balance with Token
    const balanceRes = await request(app)
      .get('/api/wallet/balance')
      .set('Authorization', `Bearer ${token}`);
    expect(balanceRes.status).toBe(200);
    expect(balanceRes.body.balance).toBe(0);
    expect(balanceRes.body.wallet_number).toBe(regRes.body.wallet.wallet_number);
  });

  // 10. endpoint wallet tanpa token mengembalikan 401
  test('10. endpoint wallet tanpa token mengembalikan 401 UNAUTHORIZED', async () => {
    const endpoints = [
      { method: 'get', url: '/api/wallet/balance' },
      { method: 'post', url: '/api/wallet/topup' },
      { method: 'post', url: '/api/wallet/transfer' },
      { method: 'get', url: '/api/wallet/transactions' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.url);
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  test('POST /api/wallet/topup dan /transfer tanpa Idempotency-Key mengembalikan 400', async () => {
    // Register & Login
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Tester',
      email: 'tester@kampus.id',
      password: 'password123',
    });
    const login = await request(app).post('/api/auth/login').send({
      email: 'tester@kampus.id',
      password: 'password123',
    });
    const token = login.body.token;

    // Topup without header
    const topupRes = await request(app)
      .post('/api/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 50000 });
    expect(topupRes.status).toBe(400);
    expect(topupRes.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');

    // Transfer without header
    const transferRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .send({ to_wallet_number: '1234567890', amount: 50000 });
    expect(transferRes.status).toBe(400);
    expect(transferRes.body.error.code).toBe('MISSING_IDEMPOTENCY_KEY');
  });

  test('Alur transaksi dan histori ledger via API', async () => {
    // Register User 1 & 2
    const u1 = await request(app).post('/api/auth/register').send({
      name: 'Sender',
      email: 'sender@kampus.id',
      password: 'password123',
    });
    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Receiver',
      email: 'receiver@kampus.id',
      password: 'password123',
    });

    const login1 = await request(app).post('/api/auth/login').send({
      email: 'sender@kampus.id',
      password: 'password123',
    });
    const token1 = login1.body.token;

    // Set PIN for User 1
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${token1}`)
      .send({ pin: '123456' });

    // Top up 100.000 for User 1
    const topupRes = await request(app)
      .post('/api/wallet/topup')
      .set('Authorization', `Bearer ${token1}`)
      .set('Idempotency-Key', 'topup-key-abc')
      .send({ amount: 100000 });
    expect(topupRes.status).toBe(200);
    expect(topupRes.body.balance).toBe(100000);

    // Transfer 40.000 to User 2
    const transferRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token1}`)
      .set('Idempotency-Key', 'transfer-key-xyz')
      .send({
        to_wallet_number: u2.body.wallet.wallet_number,
        amount: 40000,
        pin: '123456',
        description: 'Beli makan siang',
      });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.balance).toBe(60000);

    // Replay transfer with same Idempotency-Key -> 200 with idempotent_replay: true
    const replayRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token1}`)
      .set('Idempotency-Key', 'transfer-key-xyz')
      .send({
        to_wallet_number: u2.body.wallet.wallet_number,
        amount: 40000,
        pin: '123456',
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.idempotent_replay).toBe(true);

    // Check transaction history
    const historyRes = await request(app)
      .get('/api/wallet/transactions?page=1&limit=10')
      .set('Authorization', `Bearer ${token1}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.transactions).toHaveLength(2);
    // Newest first: TRANSFER_OUT then TOPUP
    expect(historyRes.body.transactions[0].type).toBe('TRANSFER_OUT');
    expect(historyRes.body.transactions[0].balance_before).toBe(100000);
    expect(historyRes.body.transactions[0].balance_after).toBe(60000);

    expect(historyRes.body.transactions[1].type).toBe('TOPUP');
    expect(historyRes.body.transactions[1].balance_before).toBe(0);
    expect(historyRes.body.transactions[1].balance_after).toBe(100000);
  });

  test('Register dengan email yang sudah ada mengembalikan 409 EMAIL_EXISTS', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Existing User',
      email: 'duplicate@kampus.id',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Another User',
      email: 'duplicate@kampus.id',
      password: 'password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
  });

  test('Login dengan password salah mengembalikan 401 INVALID_CREDENTIALS', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Auth Test',
      email: 'authtest@kampus.id',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'authtest@kampus.id',
      password: 'wrongpassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('Express menyajikan frontend static dan fallback index.html untuk route non-/api', async () => {
    const resRoot = await request(app).get('/');
    expect(resRoot.status).toBe(200);
    expect(resRoot.headers['content-type']).toMatch(/html/);

    const resLogin = await request(app).get('/login');
    expect(resLogin.status).toBe(200);
    expect(resLogin.headers['content-type']).toMatch(/html/);
  });
});
