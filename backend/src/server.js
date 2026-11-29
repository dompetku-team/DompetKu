const app = require('./app');
const config = require('./config/env');

const PORT = config.port || 8000;

app.listen(PORT, () => {
  console.log(`DompetKu backend server running on port ${PORT} [${config.nodeEnv}]`);
});
