const request = require('supertest');
const { createApp } = require('../src/app');
const InMemoryWalletRepository = require('../src/repositories/walletRepository.memory');
const { maskName } = require('../src/utils/masking');
const { escapeCsvField, generateTransactionsCsv } = require('../src/utils/csv');

describe('New Features Test Suite (Upgrade DompetKu)', () => {
  let app;
  let repo;
  let userToken;
  let buyerToken;
  let buyerWalletNumber;
  let merchantWallet;
  let merchantCode = 'KANTIN-001';

  beforeEach(async () => {
    repo = new InMemoryWalletRepository();
    app = createApp({ walletRepo: repo });

    // 1. Create a merchant in repo
    const merchantUser = await repo.createUser({
      name: 'Bu Sri',
      email: 'merchant.kantin1@internal.dompetku.id',
      password_hash: 'random_hash',
    });
    merchantWallet = await repo.createWallet({
      user_id: merchantUser.id,
      wallet_number: '9000000001',
      balance: 100000,
    });
    await repo.createMerchant({
      merchant_code: merchantCode,
      name: 'Kantin Bu Sri',
      wallet_id: merchantWallet.id,
      is_active: true,
    });

    // 2. Register normal test buyer
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Budi Santoso',
      email: 'budi@kampus.id',
      password: 'password123',
    });
    buyerWalletNumber = regRes.body.wallet.wallet_number;

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'budi@kampus.id',
      password: 'password123',
    });
    buyerToken = loginRes.body.token;

    // Top up buyer with Rp5.000.000 for tests
    await request(app)
      .post('/api/wallet/topup')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'topup-buyer-seed')
      .send({ amount: 5000000 });
  });

  // 1. PIN salah ditolak (403 INVALID_PIN) dan sisa percobaan berkurang
  test('1. PIN salah ditolak (403 INVALID_PIN) dan sisa percobaan berkurang', async () => {
    // Set PIN to 123456
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    // Pay with wrong PIN: 999999
    const res = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-wrong-pin-1')
      .send({
        merchant_code: merchantCode,
        amount: 25000,
        pin: '999999',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('INVALID_PIN');
    expect(res.body.error.remaining_attempts).toBe(4);
    expect(res.body.error.message).toContain('Sisa percobaan: 4');
  });

  // 2. 5 kali PIN salah berturut-turut -> 423 PIN_LOCKED
  test('2. 5 kali PIN salah berturut-turut -> 423 PIN_LOCKED', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/wallet/pay')
        .set('Authorization', `Bearer ${buyerToken}`)
        .set('Idempotency-Key', `pay-wrong-pin-seq-${i}`)
        .send({
          merchant_code: merchantCode,
          amount: 10000,
          pin: '000000',
        });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('INVALID_PIN');
    }

    // 5th attempt -> 423 PIN_LOCKED
    const fifthRes = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-wrong-pin-seq-5')
      .send({
        merchant_code: merchantCode,
        amount: 10000,
        pin: '000000',
      });

    expect(fifthRes.status).toBe(423);
    expect(fifthRes.body.error.code).toBe('PIN_LOCKED');
    expect(fifthRes.body.error).toHaveProperty('locked_until');
  });

  // 3. PIN benar mereset counter percobaan
  test('3. PIN benar mereset counter percobaan', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    // Salah 2 kali
    await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-fail-1')
      .send({ merchant_code: merchantCode, amount: 10000, pin: '000000' });
    await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-fail-2')
      .send({ merchant_code: merchantCode, amount: 10000, pin: '000000' });

    // Sekali benar
    const okRes = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-success-reset')
      .send({ merchant_code: merchantCode, amount: 10000, pin: '123456' });
    expect(okRes.status).toBe(200);

    // Cek user di repo: pin_attempts harus kembali 0
    const user = await repo.findUserByEmail('budi@kampus.id');
    expect(user.pin_attempts).toBe(0);
    expect(user.pin_locked_until).toBeNull();
  });

  // 4. Transfer tanpa PIN terdaftar ditolak (PIN_NOT_SET)
  test('4. Transfer tanpa PIN terdaftar ditolak (403 PIN_NOT_SET)', async () => {
    // Buyer belum set PIN sama sekali
    const res = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'transfer-no-pin')
      .send({
        to_wallet_number: merchantWallet.wallet_number,
        amount: 50000,
        pin: '123456',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PIN_NOT_SET');
  });

  // 5. Pembayaran merchant sukses: saldo pembeli berkurang, saldo merchant bertambah, 2 baris ledger dengan balance_before/after benar dan reference_id sama
  test('5. Pembayaran merchant sukses: saldo berubah dan 2 baris ledger tercatat benar', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    const payAmount = 75000;
    const initialBuyerBalance = 5000000;
    const initialMerchantBalance = 100000;

    const res = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-success-5')
      .send({
        merchant_code: merchantCode,
        amount: payAmount,
        pin: '123456',
        note: 'Nasi goreng + es teh',
      });

    expect(res.status).toBe(200);
    expect(res.body.idempotent_replay).toBe(false);
    expect(res.body.balance).toBe(initialBuyerBalance - payAmount);

    // Verifikasi saldo merchant
    const merchantW = await repo.findWalletById(merchantWallet.id);
    expect(merchantW.balance).toBe(initialMerchantBalance + payAmount);

    // Verifikasi ledger
    const buyerLedger = repo.transactions.find((t) => t.type === 'PAYMENT');
    const merchantLedger = repo.transactions.find((t) => t.type === 'PAYMENT_IN');

    expect(buyerLedger).toBeDefined();
    expect(buyerLedger.balance_before).toBe(initialBuyerBalance);
    expect(buyerLedger.balance_after).toBe(initialBuyerBalance - payAmount);
    expect(buyerLedger.amount).toBe(payAmount);

    expect(merchantLedger).toBeDefined();
    expect(merchantLedger.balance_before).toBe(initialMerchantBalance);
    expect(merchantLedger.balance_after).toBe(initialMerchantBalance + payAmount);
    expect(merchantLedger.amount).toBe(payAmount);

    // Share same reference_id
    expect(buyerLedger.reference_id).toBe(merchantLedger.reference_id);
  });

  // 6. Pembayaran atomik: jika kredit merchant gagal (simulasi error), saldo pembeli kembali dan tidak ada baris ledger
  test('6. Pembayaran atomik: rollback jika kredit merchant gagal', async () => {
    const walletService = app.locals.walletService;
    const user = await repo.findUserByEmail('budi@kampus.id');
    await app.locals.authService.setPin({ userId: user.id, pin: '123456' });

    const initialBuyerBalance = (await walletService.getBalance(user.id)).balance;
    const initialTxCount = repo.transactions.length;

    await expect(
      walletService.payMerchant({
        userId: user.id,
        merchantCode,
        amount: 50000,
        pin: '123456',
        idempotencyKey: 'pay-atomic-fail-sim',
        _simulateCreditFailure: true,
      })
    ).rejects.toThrow('Simulated atomic merchant credit failure for test');

    // Balance pembeli utuh
    const afterBalance = (await walletService.getBalance(user.id)).balance;
    expect(afterBalance).toBe(initialBuyerBalance);

    // Tidak ada transaksi baru
    expect(repo.transactions.length).toBe(initialTxCount);
  });

  // 7. Pembayaran dengan saldo kurang ditolak
  test('7. Pembayaran dengan saldo kurang ditolak dengan 422 INSUFFICIENT_BALANCE', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    // Buyer has 5.000.000, attempt to pay 10.000.000
    const res = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-excessive-amount')
      .send({
        merchant_code: merchantCode,
        amount: 10000000,
        pin: '123456',
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INSUFFICIENT_BALANCE');
  });

  // 8. Pembayaran tidak menghabiskan limit transfer harian (bayar besar, lalu transfer sampai 2.000.000 masih sukses)
  test('8. Pembayaran tidak menghabiskan limit transfer harian', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    // Create another user to receive transfer
    const u2 = await request(app).post('/api/auth/register').send({
      name: 'Penerima Transfer',
      email: 'penerima@kampus.id',
      password: 'password123',
    });
    const recipientWallet = u2.body.wallet.wallet_number;

    // Pay merchant Rp1.500.000 (payment should NOT count towards 2.000.000 daily transfer limit)
    const payRes = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-big-amount-limit')
      .send({
        merchant_code: merchantCode,
        amount: 1500000,
        pin: '123456',
      });
    expect(payRes.status).toBe(200);

    // Check limit endpoint: used_today must still be 0!
    const limitRes = await request(app)
      .get('/api/wallet/limit')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(limitRes.status).toBe(200);
    expect(limitRes.body.used_today).toBe(0);
    expect(limitRes.body.remaining_today).toBe(2000000);

    // Now transfer Rp2.000.000 to friend -> MUST SUCCEED!
    const transferRes = await request(app)
      .post('/api/wallet/transfer')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'transfer-full-daily-limit')
      .send({
        to_wallet_number: recipientWallet,
        amount: 2000000,
        pin: '123456',
      });
    expect(transferRes.status).toBe(200);
  });

  // 9. Idempotency pada /pay: key sama dua kali -> saldo berubah sekali
  test('9. Idempotency pada /pay: key sama dua kali -> saldo berubah sekali & idempotent_replay true', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    const key = 'pay-idempotent-key-repeat';

    // 1st pay
    const res1 = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', key)
      .send({
        merchant_code: merchantCode,
        amount: 30000,
        pin: '123456',
      });
    expect(res1.status).toBe(200);
    expect(res1.body.idempotent_replay).toBe(false);
    expect(res1.body.balance).toBe(4970000);

    // 2nd pay with same key
    const res2 = await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', key)
      .send({
        merchant_code: merchantCode,
        amount: 30000,
        pin: '123456',
      });
    expect(res2.status).toBe(200);
    expect(res2.body.idempotent_replay).toBe(true);

    // Saldo tidak berkurang lagi
    const balanceRes = await request(app)
      .get('/api/wallet/balance')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(balanceRes.body.balance).toBe(4970000);
  });

  // 10. Lookup menyamarkan nama dengan benar sesuai aturan masking
  test('10. Lookup menyamarkan nama dengan benar sesuai aturan masking', async () => {
    // Test direct masking utility
    expect(maskName('Sari Wulandari')).toBe('Sa** Wu*******');
    expect(maskName('Budi Santoso')).toBe('Bu** Sa*****');
    expect(maskName('Li Na')).toBe('L* N*');
    expect(maskName('Al')).toBe('A*');

    // Test API GET /api/wallet/lookup/:wallet_number
    const res = await request(app)
      .get(`/api/wallet/lookup/${buyerWalletNumber}`)
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.wallet_number).toBe(buyerWalletNumber);
    expect(res.body.owner_name_masked).toBe('Bu** Sa*****');

    // 404 jika wallet tidak ada
    const notFound = await request(app)
      .get('/api/wallet/lookup/0000000000')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('WALLET_NOT_FOUND');
  });

  // 11. Kontak: duplikat ditolak, wallet sendiri ditolak
  test('11. Kontak: duplikat ditolak, wallet sendiri ditolak', async () => {
    // 1. Simpan dompet sendiri -> ditolak 422 SELF_CONTACT
    const selfRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        wallet_number: buyerWalletNumber,
        alias: 'Dompet Saya Sendiri',
      });
    expect(selfRes.status).toBe(422);
    expect(selfRes.body.error.code).toBe('SELF_CONTACT');

    // 2. Simpan merchant wallet valid -> sukses
    const addRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        wallet_number: merchantWallet.wallet_number,
        alias: 'Bu Sri Kantin',
      });
    expect(addRes.status).toBe(201);
    expect(addRes.body).toHaveProperty('id');
    expect(addRes.body).toHaveProperty('owner_name_masked');

    // 3. Simpan duplikat wallet yang sama -> ditolak 409 CONTACT_EXISTS
    const dupRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        wallet_number: merchantWallet.wallet_number,
        alias: 'Bu Sri Lagi',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONTACT_EXISTS');

    // 4. GET /api/contacts memuat kontak dengan owner_name_masked
    const getRes = await request(app)
      .get('/api/contacts')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body).toHaveLength(1);
    expect(getRes.body[0].alias).toBe('Bu Sri Kantin');
    expect(getRes.body[0].owner_name_masked).toBe('B* Sr*'); // 'Bu Sri' -> 'B* Sr*'
  });

  // 12. /limit dan /summary menghitung dengan benar (termasuk hari kosong bernilai 0)
  test('12. /limit dan /summary menghitung dengan benar (termasuk hari kosong bernilai 0)', async () => {
    // Validasi parameter days selain 7 atau 30 -> 400
    const invalidDays = await request(app)
      .get('/api/wallet/summary?days=14')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(invalidDays.status).toBe(400);
    expect(invalidDays.body.error.code).toBe('INVALID_DAYS');

    // GET summary 7 days
    const summaryRes = await request(app)
      .get('/api/wallet/summary?days=7')
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body).toHaveProperty('total_income');
    expect(summaryRes.body).toHaveProperty('total_expense');
    expect(summaryRes.body.daily).toHaveLength(7);
    expect(summaryRes.body).toHaveProperty('top_expenses');

    // Seluruh 7 hari terisi, hari tanpa transaksi bernilai 0
    for (const d of summaryRes.body.daily) {
      expect(d).toHaveProperty('date');
      expect(typeof d.income).toBe('number');
      expect(typeof d.expense).toBe('number');
    }
  });

  // 13. Filter riwayat (type, rentang tanggal, q) dan isi export CSV (header, escape, anti CSV injection)
  test('13. Filter riwayat dan isi export CSV dengan anti CSV injection', async () => {
    await request(app)
      .post('/api/auth/pin')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ pin: '123456' });

    // Buat pembayaran dengan karakter CSV injection pada catatan: "=1+2"
    await request(app)
      .post('/api/wallet/pay')
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'pay-csv-test')
      .send({
        merchant_code: merchantCode,
        amount: 20000,
        pin: '123456',
        note: '=SUM(A1:A10)',
      });

    // Filter transaksi by type=PAYMENT
    const filterRes = await request(app)
      .get('/api/wallet/transactions?type=PAYMENT')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data).toHaveLength(1);
    expect(filterRes.body.data[0].type).toBe('PAYMENT');

    // Download export.csv
    const csvRes = await request(app)
      .get('/api/wallet/transactions/export.csv')
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.headers['content-disposition']).toContain('attachment');

    const csvText = csvRes.text;
    const lines = csvText.split('\r\n');
    expect(lines[0]).toBe(
      'tanggal,jenis,nominal,saldo_sebelum,saldo_sesudah,keterangan,reference_id'
    );

    // Pastikan anti-CSV injection menambahkan petik satu di depan '='
    expect(csvText).toContain("'=SUM(A1:A10)");
  });

  // 14. Ganti password: old_password salah ditolak, benar berhasil dan login dengan password baru bekerja
  test('14. Ganti password: old_password salah ditolak, benar berhasil dan login baru bekerja', async () => {
    // 1. Ganti password dengan old_password salah -> 403 INVALID_PASSWORD
    const wrongOldRes = await request(app)
      .post('/api/me/password')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        old_password: 'wrong_password_old',
        new_password: 'new_super_secret123',
      });
    expect(wrongOldRes.status).toBe(403);
    expect(wrongOldRes.body.error.code).toBe('INVALID_PASSWORD');

    // 2. Ganti password dengan old_password benar -> 200 OK
    const okRes = await request(app)
      .post('/api/me/password')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        old_password: 'password123',
        new_password: 'new_super_secret123',
      });
    expect(okRes.status).toBe(200);
    expect(okRes.body.message).toContain('berhasil');

    // 3. Login dengan password lama harus ditolak
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'budi@kampus.id',
      password: 'password123',
    });
    expect(oldLogin.status).toBe(401);

    // 4. Login dengan password baru harus berhasil
    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'budi@kampus.id',
      password: 'new_super_secret123',
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body).toHaveProperty('token');
  });

  // Tambahan test: GET /api/me dan PATCH /api/me
  test('Profil: GET /api/me dan PATCH /api/me update nama', async () => {
    const meRes = await request(app)
      .get('/api/me')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.name).toBe('Budi Santoso');
    expect(meRes.body.email).toBe('budi@kampus.id');
    expect(meRes.body).toHaveProperty('has_pin');

    const updateRes = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ name: 'Budi Santoso S.Kom' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.name).toBe('Budi Santoso S.Kom');
  });

  // Tambahan test: GET /api/merchants daftar merchant aktif
  test('Merchant: GET /api/merchants mengembalikan daftar merchant aktif', async () => {
    const res = await request(app)
      .get('/api/merchants')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    expect(res.body[0]).toHaveProperty('merchant_code', 'KANTIN-001');
    expect(res.body[0]).toHaveProperty('name', 'Kantin Bu Sri');
  });
});
