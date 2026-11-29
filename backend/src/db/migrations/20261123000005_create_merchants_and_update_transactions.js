/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  // 1. Create merchants table
  await knex.schema.createTable('merchants', (table) => {
    table.bigIncrements('id').primary();
    table.string('merchant_code', 50).notNullable().unique();
    table.string('name', 100).notNullable();
    table.bigInteger('wallet_id').unsigned().notNullable()
      .references('id').inTable('wallets').onDelete('CASCADE');
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 2. Modify transactions type enum to include PAYMENT and PAYMENT_IN
  await knex.raw(
    "ALTER TABLE transactions MODIFY COLUMN type ENUM('TOPUP','TRANSFER_OUT','TRANSFER_IN','PAYMENT','PAYMENT_IN') NOT NULL"
  );
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('merchants');
  await knex.raw(
    "ALTER TABLE transactions MODIFY COLUMN type ENUM('TOPUP','TRANSFER_OUT','TRANSFER_IN') NOT NULL"
  );
};
