const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { AppError } = require('../middleware/errorHandler');
const {
  hashPassword,
  comparePassword,
  hashPin,
  comparePin,
} = require('../utils/security');

class AuthService {
  constructor(walletRepo) {
    this.walletRepo = walletRepo;
  }

  generateWalletNumber() {
    const firstDigit = Math.floor(Math.random() * 9) + 1; // 1-9
    const remainingDigits = Math.floor(Math.random() * 1000000000)
      .toString()
      .padStart(9, '0');
    return `${firstDigit}${remainingDigits}`;
  }

  async register({ name, email, password }) {
    const existing = await this.walletRepo.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar');
    }

    const passwordHash = await hashPassword(password);

    return await this.walletRepo.transaction(async (trx) => {
      const user = await trx.createUser({
        name,
        email,
        password_hash: passwordHash,
      });

      // Generate a unique 10-digit wallet number
      let walletNumber;
      let isUnique = false;
      let attempts = 0;
      while (!isUnique && attempts < 10) {
        attempts++;
        walletNumber = this.generateWalletNumber();
        const existingWallet = await trx.findWalletByNumber(walletNumber);
        if (!existingWallet) {
          isUnique = true;
        }
      }

      if (!isUnique) {
        throw new AppError(500, 'WALLET_GENERATION_FAILED', 'Gagal membuat nomor dompet unik');
      }

      const wallet = await trx.createWallet({
        user_id: user.id,
        wallet_number: walletNumber,
        balance: 0,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        wallet: {
          id: wallet.id,
          wallet_number: wallet.wallet_number,
          balance: Number(wallet.balance),
        },
      };
    });
  }

  async login({ email, password }) {
    const user = await this.walletRepo.findUserByEmail(email);
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
    }

    const isMatch = await comparePassword(password, user.password_hash);
    if (!isMatch) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
    }

    const wallet = await this.walletRepo.findWalletByUserId(user.id);
    if (!wallet) {
      throw new AppError(404, 'WALLET_NOT_FOUND', 'Dompet pengguna tidak ditemukan');
    }

    const payload = {
      userId: user.id,
      email: user.email,
      walletId: wallet.id,
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        wallet: {
          id: wallet.id,
          wallet_number: wallet.wallet_number,
          balance: Number(wallet.balance),
        },
      },
    };
  }

  // --- PIN Operations ---
  async setPin({ userId, pin, old_pin }) {
    if (!pin || !/^\d{6}$/.test(String(pin))) {
      throw new AppError(400, 'VALIDATION_ERROR', 'PIN harus berupa 6 digit angka');
    }

    const user = await this.walletRepo.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    // Check if user already has a PIN
    if (user.pin_hash) {
      if (!old_pin) {
        throw new AppError(403, 'INVALID_PIN', 'old_pin wajib disertakan untuk mengubah PIN');
      }

      // Check if locked
      if (user.pin_locked_until && new Date() < new Date(user.pin_locked_until)) {
        throw new AppError(423, 'PIN_LOCKED', 'PIN terkunci karena 5 kali salah', {
          locked_until: user.pin_locked_until,
        });
      }

      const isOldMatch = await comparePin(String(old_pin), user.pin_hash);
      if (!isOldMatch) {
        const attempts = (user.pin_attempts || 0) + 1;
        if (attempts >= 5) {
          const lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
          await this.walletRepo.updateUser(user.id, {
            pin_attempts: attempts,
            pin_locked_until: lockedUntil,
          });
          throw new AppError(423, 'PIN_LOCKED', 'PIN terkunci selama 15 menit karena 5 kali salah', {
            locked_until: lockedUntil,
          });
        }

        await this.walletRepo.updateUser(user.id, { pin_attempts: attempts });
        const remaining = 5 - attempts;
        throw new AppError(403, 'INVALID_PIN', `PIN lama salah. Sisa percobaan: ${remaining}`, {
          remaining_attempts: remaining,
        });
      }
    }

    const hashedPin = await hashPin(String(pin));
    await this.walletRepo.updateUser(user.id, {
      pin_hash: hashedPin,
      pin_attempts: 0,
      pin_locked_until: null,
    });

    return {
      message: user.pin_hash ? 'PIN berhasil diubah' : 'PIN berhasil dibuat',
    };
  }

  async verifyPin(user, pin) {
    if (!pin) {
      throw new AppError(403, 'INVALID_PIN', 'PIN wajib disertakan');
    }

    if (!user.pin_hash) {
      throw new AppError(403, 'PIN_NOT_SET', 'PIN transaksi belum diatur');
    }

    // Check lock
    if (user.pin_locked_until) {
      if (new Date() < new Date(user.pin_locked_until)) {
        throw new AppError(423, 'PIN_LOCKED', 'PIN terkunci selama 15 menit karena 5 kali salah', {
          locked_until: user.pin_locked_until,
        });
      }
      // Lock has expired
      await this.walletRepo.updateUser(user.id, {
        pin_attempts: 0,
        pin_locked_until: null,
      });
      user.pin_attempts = 0;
      user.pin_locked_until = null;
    }

    const isMatch = await comparePin(String(pin), user.pin_hash);
    if (!isMatch) {
      const attempts = (user.pin_attempts || 0) + 1;
      if (attempts >= 5) {
        const lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        await this.walletRepo.updateUser(user.id, {
          pin_attempts: attempts,
          pin_locked_until: lockedUntil,
        });
        throw new AppError(423, 'PIN_LOCKED', 'PIN terkunci selama 15 menit karena 5 kali salah', {
          locked_until: lockedUntil,
        });
      }

      await this.walletRepo.updateUser(user.id, { pin_attempts: attempts });
      const remaining = 5 - attempts;
      throw new AppError(403, 'INVALID_PIN', `PIN salah. Sisa percobaan: ${remaining}`, {
        remaining_attempts: remaining,
      });
    }

    // Reset attempts if correct
    if (user.pin_attempts > 0 || user.pin_locked_until) {
      await this.walletRepo.updateUser(user.id, {
        pin_attempts: 0,
        pin_locked_until: null,
      });
    }

    return true;
  }

  // --- Profile Operations ---
  async getProfile(userId) {
    const user = await this.walletRepo.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    const wallet = await this.walletRepo.findWalletByUserId(userId);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      wallet_number: wallet ? wallet.wallet_number : null,
      created_at: user.created_at,
      has_pin: Boolean(user.pin_hash),
    };
  }

  async updateProfile(userId, { name }) {
    const trimmed = (name || '').trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nama harus antara 2 hingga 100 karakter');
    }

    await this.walletRepo.updateUser(userId, { name: trimmed });
    return await this.getProfile(userId);
  }

  async changePassword(userId, { old_password, new_password }) {
    if (!old_password) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Password lama wajib diisi');
    }
    if (!new_password || new_password.length < 8) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Password baru minimal 8 karakter');
    }

    const user = await this.walletRepo.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }

    const isMatch = await comparePassword(old_password, user.password_hash);
    if (!isMatch) {
      throw new AppError(403, 'INVALID_PASSWORD', 'Password lama tidak sesuai');
    }

    const newHash = await hashPassword(new_password);
    await this.walletRepo.updateUser(userId, { password_hash: newHash });

    return {
      message: 'Password berhasil diubah',
    };
  }
}

module.exports = AuthService;
