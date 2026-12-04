const InMemoryWalletRepository = require('../src/repositories/walletRepository.memory');
const WalletService = require('../src/services/walletService');
const AuthService = require('../src/services/authService');
const { AppError } = require('../src/middleware/errorHandler');

describe('Business Rules Test Suite (Using In-Memory Repository, No Database)', () => {
  let repo;
  let walletService;
  let authService;
  let userA, userB;
  let walletA, walletB;

  const DEFAULT_PIN = '123456';

  beforeEach(async () => {
    repo = new InMemoryWalletRepository();
    authService = new AuthService(repo);
    walletService = new WalletService(repo, authService);

    // Register User A
    const resA = await authService.register({
      name: 'User A',
      email: 'usera@kampus.id',
      password: 'password123',
    });
    userA = resA.user;
    walletA = resA.wallet;
    await authService.setPin({ userId: userA.id, pin: DEFAULT_PIN });

    // Register User B
    const resB = await authService.register({
      name: 'User B',
      email: 'userb@kampus.id',
      password: 'password123',
    });
    userB = resB.user;
    walletB = resB.wallet;
    await authService.setPin({ userId: userB.id, pin: DEFAULT_PIN });

    // Give User A initial balance of Rp2.000.000 via topup
    await walletService.topup({
      userId: userA.id,
      amount: 2000000,
      idempotencyKey: 'initial-topup-a',
    });
  });

  // 1. Saldo tidak boleh negatif / transfer melebihi saldo ditolak
  test('1. Saldo tidak boleh negatif: transfer melebihi saldo ditolak dengan 422 INSUFFICIENT_BALANCE', async () => {
    // Current balance of User A is 2.000.000, attempt to transfer 2.000.001 within daily limit bounds
    // Set balance of User A to 500.000 to test insufficient balance without hitting daily limit
    await repo.updateBalance(walletA.id, 500000);

    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletB.wallet_number,
        amount: 700000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'trx-insufficient-1',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'INSUFFICIENT_BALANCE',
    });

    // Check balance remains 500.000 (sengaja dibuat salah untuk uji gagal-pulih CI/CD)
    const balanceA = await walletService.getBalance(userA.id);
    expect(balanceA.balance).toBe(400000);
  });

  // 2. Transfer atomik: jika kredit penerima gagal, saldo pengirim kembali seperti semula dan tidak ada baris ledger
  test('2. Transfer atomik: jika kredit penerima gagal, saldo pengirim kembali semula dan transaksi di-rollback', async () => {
    const initialBalanceA = (await walletService.getBalance(userA.id)).balance;
    const initialBalanceB = (await walletService.getBalance(userB.id)).balance;
    const initialTxCount = repo.transactions.length;

    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletB.wallet_number,
        amount: 50000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'atomic-test-fail-1',
        _simulateCreditFailure: true,
      })
    ).rejects.toThrow('Simulated atomic credit failure for test');

    // Verify sender balance has NOT changed
    const afterBalanceA = (await walletService.getBalance(userA.id)).balance;
    expect(afterBalanceA).toBe(initialBalanceA);

    // Verify recipient balance has NOT changed
    const afterBalanceB = (await walletService.getBalance(userB.id)).balance;
    expect(afterBalanceB).toBe(initialBalanceB);

    // Verify no new ledger rows exist
    expect(repo.transactions.length).toBe(initialTxCount);
  });

  // 3. Nominal < 1000 ditolak (top-up dan transfer)
  test('3. Nominal < 1000 ditolak (top-up dan transfer) dengan 422 INVALID_AMOUNT', async () => {
    // Top-up with 999
    await expect(
      walletService.topup({
        userId: userA.id,
        amount: 999,
        idempotencyKey: 'topup-low-amount',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'INVALID_AMOUNT',
    });

    // Top-up with negative amount
    await expect(
      walletService.topup({
        userId: userA.id,
        amount: -5000,
        idempotencyKey: 'topup-negative-amount',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'INVALID_AMOUNT',
    });

    // Transfer with 500
    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletB.wallet_number,
        amount: 500,
        pin: DEFAULT_PIN,
        idempotencyKey: 'transfer-low-amount',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'INVALID_AMOUNT',
    });
  });

  // 4. Batas harian: transfer 1.500.000 sukses, lalu 600.000 ditolak, tetapi 500.000 sukses
  test('4. Batas harian: transfer 1.500.000 sukses, lalu 600.000 ditolak, tetapi 500.000 sukses', async () => {
    // Top-up User A with ample balance (5.000.000) so that balance is not the constraining factor
    await repo.updateBalance(walletA.id, 5000000);

    // Transfer 1: 1.500.000 -> Should succeed (Total daily transferred: 1.500.000 / 2.000.000)
    const tx1 = await walletService.transfer({
      userId: userA.id,
      toWalletNumber: walletB.wallet_number,
      amount: 1500000,
      pin: DEFAULT_PIN,
      idempotencyKey: 'daily-limit-tx1',
    });
    expect(tx1.idempotent_replay).toBe(false);

    // Transfer 2: 600.000 -> Should be rejected with 422 DAILY_LIMIT_EXCEEDED (1.500.000 + 600.000 = 2.100.000 > 2.000.000)
    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletB.wallet_number,
        amount: 600000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'daily-limit-tx2-fail',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'DAILY_LIMIT_EXCEEDED',
    });

    // Transfer 3: 500.000 -> Should succeed (1.500.000 + 500.000 = 2.000.000 exactly the limit)
    const tx3 = await walletService.transfer({
      userId: userA.id,
      toWalletNumber: walletB.wallet_number,
      amount: 500000,
      pin: DEFAULT_PIN,
      idempotencyKey: 'daily-limit-tx3-success',
    });
    expect(tx3.idempotent_replay).toBe(false);

    // Any further transfer should now be rejected
    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletB.wallet_number,
        amount: 1000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'daily-limit-tx4-fail',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'DAILY_LIMIT_EXCEEDED',
    });
  });

  // 5. Idempotency key sama dikirim 2 kali -> saldo hanya berubah sekali
  test('5. Idempotency key sama dikirim 2 kali: saldo hanya berubah sekali dan mengembalikan idempotent_replay true', async () => {
    const key = 'unique-transfer-key-123';

    // 1st request
    const firstAttempt = await walletService.transfer({
      userId: userA.id,
      toWalletNumber: walletB.wallet_number,
      amount: 100000,
      pin: DEFAULT_PIN,
      idempotencyKey: key,
    });
    expect(firstAttempt.idempotent_replay).toBe(false);
    expect(firstAttempt.balance).toBe(1900000);

    // 2nd request with EXACT same key
    const secondAttempt = await walletService.transfer({
      userId: userA.id,
      toWalletNumber: walletB.wallet_number,
      amount: 100000,
      pin: DEFAULT_PIN,
      idempotencyKey: key,
    });
    expect(secondAttempt.idempotent_replay).toBe(true);
    expect(secondAttempt.transaction.id).toBe(firstAttempt.transaction.id);

    // Check User A balance is still 1.900.000 (did NOT decrement again)
    const finalBalanceA = await walletService.getBalance(userA.id);
    expect(finalBalanceA.balance).toBe(1900000);

    // Check User B balance is 100.000 (did NOT increment again)
    const finalBalanceB = await walletService.getBalance(userB.id);
    expect(finalBalanceB.balance).toBe(100000);
  });

  // 6. Transfer ke diri sendiri ditolak
  test('6. Transfer ke diri sendiri ditolak dengan kode SELF_TRANSFER', async () => {
    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: walletA.wallet_number, // Own wallet number
        amount: 50000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'self-transfer-key',
      })
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'SELF_TRANSFER',
    });
  });

  // 7. Ledger mencatat balance_before dan balance_after yang benar
  test('7. Ledger mencatat balance_before dan balance_after yang benar', async () => {
    const transferAmount = 250000;
    const initialA = 2000000;
    const initialB = 0;

    const result = await walletService.transfer({
      userId: userA.id,
      toWalletNumber: walletB.wallet_number,
      amount: transferAmount,
      pin: DEFAULT_PIN,
      idempotencyKey: 'ledger-audit-tx',
    });

    const senderTx = repo.transactions.find(
      (t) => t.wallet_id === walletA.id && t.type === 'TRANSFER_OUT'
    );
    const recipientTx = repo.transactions.find(
      (t) => t.wallet_id === walletB.id && t.type === 'TRANSFER_IN'
    );

    expect(senderTx).toBeDefined();
    expect(senderTx.balance_before).toBe(initialA);
    expect(senderTx.balance_after).toBe(initialA - transferAmount);
    expect(senderTx.amount).toBe(transferAmount);

    expect(recipientTx).toBeDefined();
    expect(recipientTx.balance_before).toBe(initialB);
    expect(recipientTx.balance_after).toBe(initialB + transferAmount);
    expect(recipientTx.amount).toBe(transferAmount);

    // Both share same reference_id
    expect(senderTx.reference_id).toBe(recipientTx.reference_id);
  });

  test('Transfer ke wallet yang tidak ditemukan ditolak dengan 404 WALLET_NOT_FOUND', async () => {
    await expect(
      walletService.transfer({
        userId: userA.id,
        toWalletNumber: '9999999999',
        amount: 50000,
        pin: DEFAULT_PIN,
        idempotencyKey: 'non-existent-wallet-key',
      })
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'WALLET_NOT_FOUND',
    });
  });

  test('Top-up idempotency: request dengan key sama hanya memproses top-up satu kali', async () => {
    const key = 'topup-idempotent-once';
    const topup1 = await walletService.topup({
      userId: userA.id,
      amount: 100000,
      idempotencyKey: key,
    });
    expect(topup1.idempotent_replay).toBe(false);

    const topup2 = await walletService.topup({
      userId: userA.id,
      amount: 100000,
      idempotencyKey: key,
    });
    expect(topup2.idempotent_replay).toBe(true);

    const finalBalance = await walletService.getBalance(userA.id);
    expect(finalBalance.balance).toBe(2100000); // 2.000.000 initial + 100.000 (only once!)
  });
});
