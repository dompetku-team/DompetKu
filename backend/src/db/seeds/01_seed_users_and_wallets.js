const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.seed = async function (knex) {
  // Clear existing entries in reverse dependency order to ensure idempotency
  if (await knex.schema.hasTable('saved_contacts')) {
    await knex('saved_contacts').del();
  }
  if (await knex.schema.hasTable('merchants')) {
    await knex('merchants').del();
  }
  await knex('transactions').del();
  await knex('wallets').del();
  await knex('users').del();

  const passwordHash = await bcrypt.hash('password123', 10);
  const pinHash = await bcrypt.hash('123456', 10);

  // 1. Insert 3 Main Demo Users (with PIN 123456)
  const [budiUserId] = await knex('users').insert({
    name: 'Budi Santoso',
    email: 'budi@kampus.id',
    password_hash: passwordHash,
    pin_hash: pinHash,
    pin_attempts: 0,
    pin_locked_until: null,
  });

  const [sariUserId] = await knex('users').insert({
    name: 'Sari Dewi',
    email: 'sari@kampus.id',
    password_hash: passwordHash,
    pin_hash: pinHash,
    pin_attempts: 0,
    pin_locked_until: null,
  });

  const [andiUserId] = await knex('users').insert({
    name: 'Andi Wijaya',
    email: 'andi@kampus.id',
    password_hash: passwordHash,
    pin_hash: pinHash,
    pin_attempts: 0,
    pin_locked_until: null,
  });

  // 2. Insert User Wallets
  const [budiWalletId] = await knex('wallets').insert({
    user_id: budiUserId,
    wallet_number: '1000000001',
    balance: 500000,
  });

  const [sariWalletId] = await knex('wallets').insert({
    user_id: sariUserId,
    wallet_number: '1000000002',
    balance: 250000,
  });

  const [andiWalletId] = await knex('wallets').insert({
    user_id: andiUserId,
    wallet_number: '1000000003',
    balance: 100000,
  });

  // 3. Insert 4 Canteen Merchants and System Accounts
  const merchantDefs = [
    {
      code: 'KANTIN-001',
      name: 'Kantin Bu Sri',
      email: 'merchant.kantin001@internal.dompetku.id',
      wallet_number: '9000000001',
      initial_balance: 150000,
    },
    {
      code: 'KANTIN-002',
      name: 'Kopi Pojok',
      email: 'merchant.kantin002@internal.dompetku.id',
      wallet_number: '9000000002',
      initial_balance: 80000,
    },
    {
      code: 'KANTIN-003',
      name: 'Warung Geprek',
      email: 'merchant.kantin003@internal.dompetku.id',
      wallet_number: '9000000003',
      initial_balance: 250000,
    },
    {
      code: 'KANTIN-004',
      name: 'Fotokopi Kampus',
      email: 'merchant.kantin004@internal.dompetku.id',
      wallet_number: '9000000004',
      initial_balance: 50000,
    },
  ];

  if (await knex.schema.hasTable('merchants')) {
    for (const m of merchantDefs) {
      const [sysUserId] = await knex('users').insert({
        name: m.name,
        email: m.email,
        password_hash: await bcrypt.hash(uuidv4(), 10), // Random non-login password
        pin_hash: null,
      });

      const [mWalletId] = await knex('wallets').insert({
        user_id: sysUserId,
        wallet_number: m.wallet_number,
        balance: m.initial_balance,
      });

      await knex('merchants').insert({
        merchant_code: m.code,
        name: m.name,
        wallet_id: mWalletId,
        is_active: true,
      });
    }
  }

  // 4. Seed Demo Ledger Transactions
  const topupBudiRef = uuidv4();
  await knex('transactions').insert({
    wallet_id: budiWalletId,
    type: 'TOPUP',
    amount: 550000,
    balance_before: 0,
    balance_after: 550000,
    reference_id: topupBudiRef,
    description: 'Initial topup kantin',
  });

  const topupSariRef = uuidv4();
  await knex('transactions').insert({
    wallet_id: sariWalletId,
    type: 'TOPUP',
    amount: 200000,
    balance_before: 0,
    balance_after: 200000,
    reference_id: topupSariRef,
    description: 'Initial topup kantin',
  });

  const transferRef = uuidv4();
  await knex('transactions').insert([
    {
      wallet_id: budiWalletId,
      type: 'TRANSFER_OUT',
      amount: 50000,
      balance_before: 550000,
      balance_after: 500000,
      counterparty_wallet_id: sariWalletId,
      reference_id: transferRef,
      description: 'Bayar makan siang',
    },
    {
      wallet_id: sariWalletId,
      type: 'TRANSFER_IN',
      amount: 50000,
      balance_before: 200000,
      balance_after: 250000,
      counterparty_wallet_id: budiWalletId,
      reference_id: transferRef,
      description: 'Bayar makan siang',
    },
  ]);

  const topupAndiRef = uuidv4();
  await knex('transactions').insert({
    wallet_id: andiWalletId,
    type: 'TOPUP',
    amount: 100000,
    balance_before: 0,
    balance_after: 100000,
    reference_id: topupAndiRef,
    description: 'Initial topup',
  });

  // Seed sample contact for Budi
  if (await knex.schema.hasTable('saved_contacts')) {
    await knex('saved_contacts').insert([
      {
        user_id: budiUserId,
        wallet_number: '1000000002',
        alias: 'Sari Teman Kelas',
      },
    ]);
  }
};
