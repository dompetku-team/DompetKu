const MySqlWalletRepository = require('./walletRepository.mysql');
const InMemoryWalletRepository = require('./walletRepository.memory');

module.exports = {
  MySqlWalletRepository,
  InMemoryWalletRepository,
};
