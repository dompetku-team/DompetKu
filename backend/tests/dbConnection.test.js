const fs = require('fs');
const os = require('os');
const path = require('path');
const buildDbConnection = require('../src/config/dbConnection');

const database = {
  host: 'db.example.test',
  port: 3306,
  user: 'dompetku',
  password: '',
  database: 'dompetku',
};

describe('buildDbConnection', () => {
  test('uses the existing non-TLS default and a bounded connect timeout', () => {
    const connection = buildDbConnection(database, {});

    expect(connection).toMatchObject({
      host: database.host,
      port: database.port,
      user: database.user,
      password: database.password,
      database: database.database,
      timezone: '+07:00',
      connectTimeout: 10000,
    });
    expect(connection).not.toHaveProperty('ssl');
  });

  test('enables certificate verification when DB_SSL=true without a CA file', () => {
    const connection = buildDbConnection(database, { DB_SSL: 'true' });

    expect(connection.ssl).toEqual({ rejectUnauthorized: true });
  });

  test('loads the configured CA file when DB_SSL=true and DB_SSL_CA_PATH is set', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dompetku-ca-'));
    const caPath = path.join(directory, 'ca.pem');
    const ca = 'test CA certificate';

    try {
      fs.writeFileSync(caPath, ca);
      const connection = buildDbConnection(database, {
        DB_SSL: 'true',
        DB_SSL_CA_PATH: caPath,
      });

      expect(connection.ssl).toEqual({
        rejectUnauthorized: true,
        ca,
      });
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('does not enable TLS for DB_SSL=false even if a CA path is provided', () => {
    const connection = buildDbConnection(database, {
      DB_SSL: 'false',
      DB_SSL_CA_PATH: 'not-read.pem',
    });

    expect(connection).not.toHaveProperty('ssl');
  });
});
