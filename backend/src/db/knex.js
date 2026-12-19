const knex = require('knex');
const knexConfig = require('../../knexfile');
const config = require('../config/env');
const buildDbConnection = require('../config/dbConnection');

const environment = config.nodeEnv === 'production' ? 'production' : 'development';
const db = knex({
  ...knexConfig[environment],
  connection: buildDbConnection(config.db),
});

module.exports = db;
