import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import userRepo from '../repositories/userRepo.js';
import activityRepo from '../repositories/activityRepo.js';
import { getJwtSecret } from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

export default {
  login: async (email, password) => {
    const normalizedEmail = String(email || '').trim();
    console.log(`[AuthService] Attempting login for: ${normalizedEmail}`);

    const user = await userRepo.findByEmail(normalizedEmail);

    if (!user) {
      console.log(`[AuthService] Login failed: User not found for ${normalizedEmail}.`);
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (user.is_active === false) {
      console.log(`[AuthService] Login failed: Account disabled for ${normalizedEmail}.`);
      throw new AppError('Your account has been disabled. Please contact admin.', 403, 'ACCOUNT_DISABLED');
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      console.log(`[AuthService] Login failed: Incorrect password for ${normalizedEmail}.`);
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        account_id: user.account_id,
        gender: user.gender,
        force_password_change: user.force_password_change
      },
      getJwtSecret(),
      { expiresIn: '8h' }
    );

    await activityRepo.log(user.id, 'Login', 'User logged in');
    console.log(`[AuthService] Login successful for: ${normalizedEmail}`);

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        account_id: user.account_id,
        group_name: user.group_name,
        password_attempts: user.password_attempts || 0,
        gender: user.gender,
        force_password_change: user.force_password_change
      }
    };
  },

  verifyUser: async (id) => {
    const user = await userRepo.findById(id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    if (user.is_active === false) {
      throw new AppError('Your account has been disabled. Please contact admin.', 403, 'ACCOUNT_DISABLED');
    }
    const { password_hash, ...safeUser } = user;
    return safeUser;
  },

  logout: async (userId) => {
    await activityRepo.log(userId, 'Logout', 'User logged out');
  },

  changePassword: async (userId, newPassword) => {
    const user = await userRepo.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const attempts = user.password_attempts || 0;
    if (attempts >= 2) throw new AppError('Maximum password changes exceeded.', 403, 'PASSWORD_LIMIT_EXCEEDED');

    const pwdHash = await bcrypt.hash(newPassword, 10);
    await userRepo.updatePassword(userId, pwdHash, attempts + 1, false);
    await activityRepo.log(userId, 'Change Password', 'Intern changed their password');

    return 2 - (attempts + 1);
  }
};
