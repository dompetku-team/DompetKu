/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.string('pin_hash', 255).nullable();
    table.integer('pin_attempts').notNullable().defaultTo(0);
    table.timestamp('pin_locked_until').nullable();
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('pin_locked_until');
    table.dropColumn('pin_attempts');
    table.dropColumn('pin_hash');
  });
};
