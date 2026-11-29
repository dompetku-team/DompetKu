const request = require('supertest');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const knex = require('../src/db/knex');
const { createApp } = require('../src/app');
const { MySqlWalletRepository } = require('../src/repositories');
const { getJakartaDateRange, getTodayJakartaDate } = require('../src/utils/date');
const { execSync } = require('child_process');

describe('MySQL 8 Integration Test Suite (Real Database on Port 3307)', () => {
  let app;
  let mysqlRepo;
  let isDbAvailable = false;

  beforeAll(async () => {
    try {
      await Promise.race([
        knex.raw('SELECT 1'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('DB Timeout')), 3000)),
      ]);
      isDbAvailable = true;
    } catch (err) {
      console.warn('⚠️  MySQL integration database is NOT available. Skipping integration test suite.');
      isDbAvailable = false;
      return;
    }

    mysqlRepo = new MySqlWalletRepository(knex);
    app = createApp({ walletRepo: mysqlRepo });
  });

  afterAll(async () => {
    if (isDbAvailable) {
      await knex.destroy();
    }
  });

  async function cleanDb() {
    await knex.raw('SET FOREIGN_KEY_CHECKS = 0');
    await knex('saved_contacts').truncate();
    await knex('merchants').truncate();
    await knex('transactions').truncate();
    await knex('wallets').truncate();
    await knex('users').truncate();
    await knex.raw('SET FOREIGN_KEY_CHECKS = 1');
  }

  async function createUserWithPin({ name, email, password = 'password123', pin = '123456', balance = 0, walletNumber }) {
    const passwordHash = await bcrypt.hash(password, 4);
    const pinHash = await bcrypt.hash(pin, 4);
    const user = await mysqlRepo.createUser({
      name,
      email,
      password_hash: passwordHash,
      pin_hash: pinHash,
    });
    const wallet = await mysqlRepo.createWallet({
      user_id: user.id,
      wallet_number: walletNumber || String(Math.floor(1000000000 + Math.random() * 9000000000)),
      balance,
    });
    return { user, wallet };
  }

  // --- Skenario 1: Register -> Login -> Balance ---
  test('Skenario 1: Register -> login -> balance: wallet otomatis terbentuk 10 digit unik', async () => {
    if (!isDbAvailable) return;
    await cleanDb();

    // 1. Register
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Mahasiswa Baru',
      email: 'maba@kampus.id',
      password: 'password123',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user).toHaveProperty('id');
    expect(regRes.body.wallet.wallet_number).toMatch(/^\d{10}$/);
    expect(Number(regRes.body.wallet.balance)).toBe(0);

    // 2. Login
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'maba@kampus.id',
      password: 'password123',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token;
    expect(token).toBeDefined();

    // 3. Balance
    const balRes = await request(app)
      .get('/api/wallet/balance')
      .set('Authorization', `Bearer ${token}`);
    expect(balRes.status).toBe(200);
    expect(balRes.body.wallet_number).toBe(regRes.body.wallet.wallet_number);
    expect(Number(balRes.body.balance)).toBe(0);
  });

  // --- Skenario 2: Top-up with ledger ---
  test('Skenario 2: Top-up saldo bertambah dan ledger mencatat balance_before/after yang benar', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user, wallet } = await createUserWithPin({ name: 'User Topup', email: 'topup@kampus.id' });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'topup@kampus.id',
      password: 'password123',
    });
    const token = loginRes.body.token;

    const key = uuidv4();
    const topupRes = await request(app)
      .post('/api/wallet/topup')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key)
      .send({ amount: 50000 });

    expect(topupRes.status).toBe(200);
    expect(Number(topupRes.body.balance)).toBe(50000);

    // Verify in MySQL ledger
    const rows = await knex('transactions').where({ wallet_id: wallet.id });
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe('TOPUP');
    expect(Number(rows[0].amount)).toBe(50000);
    expect(Number(rows[0].balance_before)).toBe(0);
    expect(Number(rows[0].balance_after)).toBe(50000);
  });

  // --- Skenario 3: Transfer sukses ---
  test('Skenario 3: Transfer sukses debit + kredit + 2 baris ledger dengan reference_id sama', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user: userA, wallet: walletA } = await createUserWithPin({
      name: 'User A',
      email: 'a@kampus.id',
      balance: 100000,
      walletNumber: '1000000001',
    });
    const { user: userB, wallet: walletB } = await createUserWithPin({
      name: 'User B',
      email: 'b@kampus.id',
      balance: 50000,
      walletNumber: '1000000002',
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'a@kampus.id', password: 'password123' });
    const tokenA = loginRes.body.token;

    const transferRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', uuidv4())
      .send({
        to_wallet_number: '1000000002',
        amount: 30000,
        pin: '123456',
        description: 'Bayar makan',
      });

    expect(transferRes.status).toBe(200);
    expect(Number(transferRes.body.balance)).toBe(70000);

    // Verify MySQL balances
    const freshA = await knex('wallets').where({ id: walletA.id }).first();
    const freshB = await knex('wallets').where({ id: walletB.id }).first();
    expect(Number(freshA.balance)).toBe(70000);
    expect(Number(freshB.balance)).toBe(80000);

    // Verify 2 ledger rows with same reference_id
    const txA = await knex('transactions').where({ wallet_id: walletA.id, type: 'TRANSFER_OUT' }).first();
    const txB = await knex('transactions').where({ wallet_id: walletB.id, type: 'TRANSFER_IN' }).first();
    expect(txA).toBeDefined();
    expect(txB).toBeDefined();
    expect(txA.reference_id).toBe(txB.reference_id);
    expect(Number(txA.amount)).toBe(30000);
    expect(Number(txB.amount)).toBe(30000);
  });

  // --- Skenario 4: ATOMIK nyata ---
  test('Skenario 4: ATOMIK nyata: kegagalan di tengah transaksi merollback seluruh saldo dan ledger', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { wallet: walletA } = await createUserWithPin({
      name: 'User Atomik',
      email: 'atomik@kampus.id',
      balance: 100000,
      walletNumber: '1000000001',
    });

    // Test transaction rollback by throwing error inside knex.transaction
    await expect(
      mysqlRepo.transaction(async (trxRepo) => {
        await trxRepo.updateBalance(walletA.id, 50000);
        await trxRepo.createTransaction({
          wallet_id: walletA.id,
          type: 'TRANSFER_OUT',
          amount: 50000,
          balance_before: 100000,
          balance_after: 50000,
          reference_id: uuidv4(),
        });
        throw new Error('Simulated database mid-flight crash');
      })
    ).rejects.toThrow('Simulated database mid-flight crash');

    // Prove sender balance is still 100000 and 0 transactions exist
    const fresh = await knex('wallets').where({ id: walletA.id }).first();
    expect(Number(fresh.balance)).toBe(100000);
    const txs = await knex('transactions').where({ wallet_id: walletA.id });
    expect(txs).toHaveLength(0);
  });

  // --- Skenario 5: CHECK constraint ---
  test('Skenario 5: CHECK constraint: saldo negatif ditolak langsung oleh MySQL 8', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { wallet } = await createUserWithPin({ name: 'Check Test', email: 'check@kampus.id', balance: 50000 });

    // Try setting negative balance via direct knex query (violates CHECK constraint)
    let error;
    try {
      await knex.raw('UPDATE wallets SET balance = -100 WHERE id = ?', [wallet.id]);
    } catch (err) {
      error = err;
    }

    expect(error).toBeDefined();
    expect(error.message).toMatch(/check_balance_non_negative|Check constraint 'check_balance_non_negative' is violated|ER_CHECK_CONSTRAINT_VIOLATED/i);
  });

  // --- Skenario 6: KONKURENSI (30 parallel transfers from 100k) ---
  test('Skenario 6: KONKURENSI: 30 transfer paralel dari Rp100.000 -> tepat 10 sukses, 20 ditolak, saldo akhir 0', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user: sender, wallet: senderWallet } = await createUserWithPin({
      name: 'Sender Race',
      email: 'race_sender@kampus.id',
      balance: 100000,
      walletNumber: '1000000010',
    });
    const { wallet: receiverWallet } = await createUserWithPin({
      name: 'Receiver Race',
      email: 'race_receiver@kampus.id',
      balance: 0,
      walletNumber: '1000000020',
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'race_sender@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    // Dispatch 30 parallel transfer requests of Rp10.000 each
    const promises = Array.from({ length: 30 }).map(() =>
      request(app)
        .post('/api/wallet/transfer')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', uuidv4())
        .send({
          to_wallet_number: '1000000020',
          amount: 10000,
          pin: '123456',
        })
    );

    const responses = await Promise.all(promises);
    const successes = responses.filter((r) => r.status === 200);
    const failures = responses.filter((r) => r.status === 422 && r.body.error?.code === 'INSUFFICIENT_BALANCE');

    expect(successes).toHaveLength(10);
    expect(failures).toHaveLength(20);

    // Verify balances
    const finalSender = await knex('wallets').where({ id: senderWallet.id }).first();
    const finalReceiver = await knex('wallets').where({ id: receiverWallet.id }).first();
    expect(Number(finalSender.balance)).toBe(0);
    expect(Number(finalReceiver.balance)).toBe(100000);
    expect(Number(finalSender.balance) + Number(finalReceiver.balance)).toBe(100000);

    // Verify exactly 10 pairs = 20 transaction rows
    const txRows = await knex('transactions');
    expect(txRows).toHaveLength(20);
  });

  // --- Skenario 7: DEADLOCK PREVENTION ---
  test('Skenario 7: DEADLOCK: 20 transfer A->B dan 20 B->A paralel tidak menyebabkan unhandled deadlock', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user: userA, wallet: walletA } = await createUserWithPin({
      name: 'User A',
      email: 'deadlock_a@kampus.id',
      balance: 200000,
      walletNumber: '1000000001',
    });
    const { user: userB, wallet: walletB } = await createUserWithPin({
      name: 'User B',
      email: 'deadlock_b@kampus.id',
      balance: 200000,
      walletNumber: '1000000002',
    });

    const [loginA, loginB] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'deadlock_a@kampus.id', password: 'password123' }),
      request(app).post('/api/auth/login').send({ email: 'deadlock_b@kampus.id', password: 'password123' }),
    ]);

    const tokenA = loginA.body.token;
    const tokenB = loginB.body.token;

    const requestsAtoB = Array.from({ length: 20 }).map(() =>
      request(app)
        .post('/api/wallet/transfer')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('Idempotency-Key', uuidv4())
        .send({ to_wallet_number: '1000000002', amount: 5000, pin: '123456' })
    );

    const requestsBtoA = Array.from({ length: 20 }).map(() =>
      request(app)
        .post('/api/wallet/transfer')
        .set('Authorization', `Bearer ${tokenB}`)
        .set('Idempotency-Key', uuidv4())
        .send({ to_wallet_number: '1000000001', amount: 5000, pin: '123456' })
    );

    const allResponses = await Promise.all([...requestsAtoB, ...requestsBtoA]);

    // Check no 500 / deadlock error occurred
    const deadlocks = allResponses.filter((r) => r.status === 500 || /deadlock/i.test(JSON.stringify(r.body)));
    expect(deadlocks).toHaveLength(0);

    // Sum of balances must remain exactly 400.000
    const finalA = await knex('wallets').where({ id: walletA.id }).first();
    const finalB = await knex('wallets').where({ id: walletB.id }).first();
    expect(Number(finalA.balance) + Number(finalB.balance)).toBe(400000);
  });

  // --- Skenario 8: IDEMPOTENCY nyata ---
  test('Skenario 8: IDEMPOTENCY: 10 request paralel dengan Idempotency-Key sama hanya mengubah saldo sekali', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user, wallet } = await createUserWithPin({
      name: 'Idem User',
      email: 'idem@kampus.id',
      balance: 10000,
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'idem@kampus.id', password: 'password123' });
    const token = loginRes.body.token;
    const sharedKey = uuidv4();

    // 10 concurrent topups with exact same key
    const promises = Array.from({ length: 10 }).map(() =>
      request(app)
        .post('/api/wallet/topup')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', sharedKey)
        .send({ amount: 20000 })
    );

    const responses = await Promise.all(promises);

    // All should return 200 without any 500 errors
    responses.forEach((r) => {
      expect(r.status).toBe(200);
      expect(Number(r.body.balance)).toBe(30000);
    });

    // Exactly one non-replay, and 9 replays
    const replays = responses.filter((r) => r.body.idempotent_replay === true);
    expect(replays.length).toBeGreaterThanOrEqual(9);

    // Balance in MySQL must be exactly 30000 (10000 + 20000 once)
    const fresh = await knex('wallets').where({ id: wallet.id }).first();
    expect(Number(fresh.balance)).toBe(30000);
    const txCount = await knex('transactions').where({ wallet_id: wallet.id });
    expect(txCount).toHaveLength(1);
  });

  // --- Skenario 9: Limit harian Asia/Jakarta & Race Condition ---
  test('Skenario 9: Limit harian akumulasi TRANSFER_OUT Asia/Jakarta dan pencegahan race condition', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { wallet: senderWallet } = await createUserWithPin({
      name: 'Limit Sender',
      email: 'limitsender@kampus.id',
      balance: 3000000,
      walletNumber: '1000000001',
    });
    await createUserWithPin({
      name: 'Limit Recipient',
      email: 'limitrcv@kampus.id',
      balance: 0,
      walletNumber: '1000000002',
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'limitsender@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    // 1. Transfer 1.500.000 -> Selesai
    const res1 = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', uuidv4())
      .send({ to_wallet_number: '1000000002', amount: 1500000, pin: '123456' });
    expect(res1.status).toBe(200);

    // 2. Transfer 600.000 -> Ditolak (total 2.100.000 > 2.000.000)
    const res2 = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', uuidv4())
      .send({ to_wallet_number: '1000000002', amount: 600000, pin: '123456' });
    expect(res2.status).toBe(422);
    expect(res2.body.error.code).toBe('DAILY_LIMIT_EXCEEDED');

    // 3. Transfer 500.000 -> Sukses (total pas 2.000.000)
    const res3 = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', uuidv4())
      .send({ to_wallet_number: '1000000002', amount: 500000, pin: '123456' });
    expect(res3.status).toBe(200);

    // 4. Parallel race condition on limit: setup fresh sender with 2.500.000 and 1.000.000 limit remaining
    const { wallet: raceWallet } = await createUserWithPin({
      name: 'Limit Race',
      email: 'limitrace@kampus.id',
      balance: 2500000,
      walletNumber: '1000000003',
    });
    // Record 1.000.000 existing transfer today
    await knex('transactions').insert({
      wallet_id: raceWallet.id,
      type: 'TRANSFER_OUT',
      amount: 1000000,
      balance_before: 3500000,
      balance_after: 2500000,
      reference_id: uuidv4(),
      created_at: new Date(),
    });

    const loginRace = await request(app).post('/api/auth/login').send({ email: 'limitrace@kampus.id', password: 'password123' });
    const raceToken = loginRace.body.token;

    // Send 5 parallel transfers of 500.000 each (only 2 can succeed before hitting 2.000.000)
    const parallelTransfers = Array.from({ length: 5 }).map(() =>
      request(app)
        .post('/api/wallet/transfer')
        .set('Authorization', `Bearer ${raceToken}`)
        .set('Idempotency-Key', uuidv4())
        .send({ to_wallet_number: '1000000002', amount: 500000, pin: '123456' })
    );

    const parallelRes = await Promise.all(parallelTransfers);
    const limitSuccess = parallelRes.filter((r) => r.status === 200);
    const limitExceeded = parallelRes.filter((r) => r.status === 422 && r.body.error?.code === 'DAILY_LIMIT_EXCEEDED');

    expect(limitSuccess).toHaveLength(2);
    expect(limitExceeded).toHaveLength(3);
  });

  // --- Skenario 10: PIN 5x salah dikunci, reset counter, idempotency key tetap utuh ---
  test('Skenario 10: PIN salah 5x dikunci 15 menit, PIN benar mereset, PIN salah tidak memakai idempotency key', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user } = await createUserWithPin({
      name: 'PIN Tester',
      email: 'pintes@kampus.id',
      balance: 100000,
      walletNumber: '1000000001',
      pin: '654321',
    });
    await createUserWithPin({
      name: 'PIN Target',
      email: 'pintgt@kampus.id',
      walletNumber: '1000000002',
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'pintes@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    const testIdemKey = uuidv4();

    // 4 wrong attempts
    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/wallet/transfer')
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', testIdemKey)
        .send({ to_wallet_number: '1000000002', amount: 10000, pin: '000000' });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('INVALID_PIN');
      expect(res.body.error.remaining_attempts).toBe(5 - i);
    }

    // 5th wrong attempt -> 423 PIN_LOCKED
    const lockedRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', testIdemKey)
      .send({ to_wallet_number: '1000000002', amount: 10000, pin: '000000' });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error.code).toBe('PIN_LOCKED');
    expect(lockedRes.body.error.locked_until).toBeDefined();

    // Verify DB columns
    const dbUser = await knex('users').where({ id: user.id }).first();
    expect(dbUser.pin_attempts).toBe(5);
    expect(dbUser.pin_locked_until).not.toBeNull();

    // Reset lock for testing idempotency key recovery with correct PIN
    await knex('users').where({ id: user.id }).update({ pin_attempts: 0, pin_locked_until: null });

    // Prove wrong PIN did NOT consume testIdemKey: repeating same key with CORRECT PIN succeeds!
    const successRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', testIdemKey)
      .send({ to_wallet_number: '1000000002', amount: 10000, pin: '654321' });
    expect(successRes.status).toBe(200);
    expect(successRes.body.idempotent_replay).toBeUndefined();
  });

  // --- Skenario 11: Pembayaran Merchant ---
  test('Skenario 11: Pembayaran merchant atomik, PAYMENT/PAYMENT_IN, tidak masuk limit harian, merchant tidak aktif ditolak', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user: buyer } = await createUserWithPin({
      name: 'Pembeli',
      email: 'buyer@kampus.id',
      balance: 100000,
      walletNumber: '1000000001',
    });

    const { user: mUser, wallet: mWallet } = await createUserWithPin({
      name: 'Kantin Bu Sri',
      email: 'kantin@internal.id',
      balance: 50000,
      walletNumber: '9000000001',
    });

    const [merchantId] = await knex('merchants').insert({
      merchant_code: 'KANTIN-001',
      name: 'Kantin Bu Sri',
      wallet_id: mWallet.id,
      is_active: true,
    });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'buyer@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    // 1. Pay Merchant
    const payRes = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', uuidv4())
      .send({
        merchant_code: 'KANTIN-001',
        amount: 25000,
        pin: '123456',
        note: 'Soto ayam',
      });

    expect(payRes.status).toBe(200);
    expect(Number(payRes.body.balance)).toBe(75000);

    // Verify MySQL ENUM rows
    const buyerTx = await knex('transactions').where({ wallet_id: buyer.id, type: 'PAYMENT' }).first();
    const merchantTx = await knex('transactions').where({ wallet_id: mWallet.id, type: 'PAYMENT_IN' }).first();
    expect(buyerTx).toBeDefined();
    expect(merchantTx).toBeDefined();

    // Prove payment does NOT consume daily limit
    const limitRes = await request(app)
      .get('/api/wallet/limit')
      .set('Authorization', `Bearer ${token}`);
    expect(limitRes.status).toBe(200);
    expect(limitRes.body.transfer_out_today).toBe(0);
    expect(limitRes.body.remaining_limit).toBe(2000000);

    // 2. Inactive merchant rejected
    await knex('merchants').where({ id: merchantId }).update({ is_active: false });
    const inactiveRes = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', uuidv4())
      .send({
        merchant_code: 'KANTIN-001',
        amount: 10000,
        pin: '123456',
      });
    expect(inactiveRes.status).toBe(404);
    expect(inactiveRes.body.error.code).toBe('MERCHANT_NOT_FOUND');
  });

  // --- Skenario 12: Kontak Favorit ---
  test('Skenario 12: Kontak unique (user_id, wallet_number), lookup menyamarkan nama, hapus kontak orang lain ditolak', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user: user1 } = await createUserWithPin({ name: 'User Satu', email: 'u1@kampus.id', walletNumber: '1000000001' });
    const { user: user2 } = await createUserWithPin({ name: 'Andi Pratama', email: 'u2@kampus.id', walletNumber: '1000000002' });

    const loginRes1 = await request(app).post('/api/auth/login').send({ email: 'u1@kampus.id', password: 'password123' });
    const token1 = loginRes1.body.token;
    const loginRes2 = await request(app).post('/api/auth/login').send({ email: 'u2@kampus.id', password: 'password123' });
    const token2 = loginRes2.body.token;

    // 1. Lookup masks name
    const lookupRes = await request(app)
      .get('/api/wallet/lookup/1000000002')
      .set('Authorization', `Bearer ${token1}`);
    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.name_masked).toBe('A*** P******');

    // 2. Add contact
    const addRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${token1}`)
      .send({ wallet_number: '1000000002', alias: 'Andi Teman' });
    expect(addRes.status).toBe(201);
    const contactId = addRes.body.contact.id;

    // 3. Duplicate contact rejected
    const dupRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${token1}`)
      .send({ wallet_number: '1000000002' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONTACT_ALREADY_EXISTS');

    // 4. Delete contact belonging to another user rejected
    const delOtherRes = await request(app)
      .delete(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(delOtherRes.status).toBe(404);
    expect(delOtherRes.body.error.code).toBe('CONTACT_NOT_FOUND');
  });

  // --- Skenario 13: Summary & Limit MySQL vs Memory parity ---
  test('Skenario 13: Summary dan limit query agregasi MySQL sama persis dengan repository memory', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { user, wallet } = await createUserWithPin({ name: 'Agg User', email: 'agg@kampus.id', balance: 500000 });

    const { startOfDay, endOfDay } = getJakartaDateRange();

    // Insert transactions
    await knex('transactions').insert([
      { wallet_id: wallet.id, type: 'TOPUP', amount: 300000, balance_before: 0, balance_after: 300000, reference_id: uuidv4() },
      { wallet_id: wallet.id, type: 'TRANSFER_OUT', amount: 100000, balance_before: 300000, balance_after: 200000, reference_id: uuidv4() },
      { wallet_id: wallet.id, type: 'PAYMENT', amount: 50000, balance_before: 200000, balance_after: 150000, reference_id: uuidv4() },
    ]);

    // Test MySQL repo methods
    const mysqlLimit = await mysqlRepo.getDailyTransferOutTotal(wallet.id, startOfDay, endOfDay);
    expect(mysqlLimit).toBe(100000);

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'agg@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    const summaryRes = await request(app)
      .get('/api/wallet/summary?days=7')
      .set('Authorization', `Bearer ${token}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.total_inflow).toBe(300000);
    expect(summaryRes.body.total_outflow).toBe(150000); // 100000 + 50000
    expect(summaryRes.body.net_change).toBe(150000);
    expect(summaryRes.body.daily_breakdown).toHaveLength(7);
  });

  // --- Skenario 14: Riwayat filter, pagination, export.csv ---
  test('Skenario 14: Riwayat filter type/from/to/q, pagination, dan export.csv dengan anti-injection', async () => {
    if (!isDbAvailable) return;
    await cleanDb();
    const { wallet } = await createUserWithPin({ name: 'Tx User', email: 'tx@kampus.id', balance: 200000 });

    const loginRes = await request(app).post('/api/auth/login').send({ email: 'tx@kampus.id', password: 'password123' });
    const token = loginRes.body.token;

    await knex('transactions').insert([
      { wallet_id: wallet.id, type: 'TOPUP', amount: 100000, balance_before: 0, balance_after: 100000, reference_id: uuidv4(), description: 'Topup ATM' },
      { wallet_id: wallet.id, type: 'TRANSFER_OUT', amount: 20000, balance_before: 100000, balance_after: 80000, reference_id: uuidv4(), description: '=SUM(A1:A10)' },
      { wallet_id: wallet.id, type: 'PAYMENT', amount: 15000, balance_before: 80000, balance_after: 65000, reference_id: uuidv4(), description: 'Kantin makan' },
    ]);

    // Filter by type=PAYMENT
    const payFilterRes = await request(app)
      .get('/api/wallet/transactions?type=PAYMENT')
      .set('Authorization', `Bearer ${token}`);
    expect(payFilterRes.status).toBe(200);
    expect(payFilterRes.body.transactions).toHaveLength(1);
    expect(payFilterRes.body.transactions[0].type).toBe('PAYMENT');

    // Filter by search q='ATM'
    const qRes = await request(app)
      .get('/api/wallet/transactions?q=ATM')
      .set('Authorization', `Bearer ${token}`);
    expect(qRes.status).toBe(200);
    expect(qRes.body.transactions).toHaveLength(1);

    // Export CSV
    const csvRes = await request(app)
      .get('/api/wallet/transactions/export.csv')
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('tanggal,jenis,nominal,saldo_sebelum,saldo_sesudah,keterangan,reference_id');
    // Anti CSV injection check on =SUM
    expect(csvRes.text).toContain("''=SUM(A1:A10)");
  });

  // --- Skenario 15: Health Check with Container Stop & Recovery ---
  test('Skenario 15: /health mengembalikan 200 saat hidup, 503 saat container mati dalam waktu cepat, dan pulih', async () => {
    if (!isDbAvailable) return;

    // 1. Live health
    const liveRes = await request(app).get('/health');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.status).toBe('ok');
    expect(liveRes.body.database).toBe('connected');

    // 2. Stop container
    try {
      execSync('docker stop dompetku-mysql-itest', { timeout: 15000 });

      const startTime = Date.now();
      const deadRes = await request(app).get('/health');
      const duration = Date.now() - startTime;

      expect(deadRes.status).toBe(503);
      expect(deadRes.body.status).toBe('error');
      expect(deadRes.body.database).toBe('disconnected');
      expect(duration).toBeLessThan(6000); // Must fail quickly within timeout, not hang
    } finally {
      // 3. Restart container and verify recovery
      execSync('docker start dompetku-mysql-itest', { timeout: 15000 });

      // Wait until alive
      let recovered = false;
      for (let i = 0; i < 20; i++) {
        try {
          const recRes = await request(app).get('/health');
          if (recRes.status === 200 && recRes.body.database === 'connected') {
            recovered = true;
            break;
          }
        } catch (e) {
          // wait
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
      expect(recovered).toBe(true);
    }
  }, 30000);
});
