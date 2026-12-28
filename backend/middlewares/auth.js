import jwt from 'jsonwebtoken';
import userRepo from '../repositories/userRepo.js';
import { AppError } from './errorHandler.js';

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500, 'CONFIG_ERROR');
  }
  return secret;
};

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return next(new AppError('Access denied, token missing.', 401, 'TOKEN_MISSING'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (err) {
      return next(err);
    }

    const user = await userRepo.findById(decoded.id);
    if (!user || user.is_active === false) {
      return next(new AppError('Your account has been disabled. Please contact admin.', 403, 'ACCOUNT_DISABLED'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

export default authenticateToken;
