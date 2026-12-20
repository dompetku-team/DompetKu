const app = require('./app');
const config = require('./config/env');

const PORT = Number(process.env.PORT) || config.port || 8000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DompetKu backend server running on port ${PORT} [${config.nodeEnv}]`);
});
