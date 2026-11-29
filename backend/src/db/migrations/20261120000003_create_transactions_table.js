/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('transactions', (table) => {
    table.bigIncrements('id').primary();
    table.bigInteger('wallet_id').unsigned().notNullable()
      .references('id').inTable('wallets').onDelete('CASCADE');
    table.enu('type', ['TOPUP', 'TRANSFER_OUT', 'TRANSFER_IN']).notNullable();
    table.bigInteger('amount').unsigned().notNullable();
    table.bigInteger('balance_before').unsigned().notNullable();
    table.bigInteger('balance_after').unsigned().notNullable();
    table.bigInteger('counterparty_wallet_id').unsigned().nullable()
      .references('id').inTable('wallets').onDelete('SET NULL');
    table.string('reference_id', 64).notNullable();
    table.string('idempotency_key', 191).nullable();
    table.string('description', 255).nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());

    table.unique(['wallet_id', 'idempotency_key']);
    table.index(['wallet_id', 'created_at']);
    table.index(['reference_id']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('transactions');
};
