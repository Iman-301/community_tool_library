import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/auth';
import { unauthorized, forbidden } from '../utils/errors';
import { findUserById } from '../db/queries';

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(unauthorized('Missing or invalid authorization header'));
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyToken(token);

    // Verify user still exists and is not suspended
    const user = findUserById.get(payload.userId);
    if (!user) {
      return next(unauthorized('User no longer exists'));
    }
    if (user.is_suspended) {
      return next(forbidden('Account suspended'));
    }

    // Refresh role in case it changed since token issuance
    req.user = { userId: user.id, email: user.email, role: user.role };
    next();
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return next(forbidden('Admin access required'));
  }
  next();
}
