const fs = require('fs');
const path = require('path');

function buildDbConnection(database, environment = process.env) {
  const connection = {
    host: database.host,
    port: database.port,
    user: database.user,
    password: database.password,
    database: database.database,
    timezone: '+07:00',
    connectTimeout: 10000,
  };

  if (String(environment.DB_SSL).toLowerCase() === 'true') {
    connection.ssl = { rejectUnauthorized: true };

    if (environment.DB_SSL_CA_PATH) {
      connection.ssl.ca = fs.readFileSync(
        path.resolve(environment.DB_SSL_CA_PATH),
        'utf8'
      );
    }
  }

  return connection;
}

module.exports = buildDbConnection;
