const knex = require('knex');
const knexConfig = require('../../knexfile');
const config = require('../config/env');

const environment = config.nodeEnv === 'production' ? 'production' : 'development';
const db = knex(knexConfig[environment]);

module.exports = db;
