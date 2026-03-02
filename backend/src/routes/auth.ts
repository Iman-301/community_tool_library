import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { createUser, findUserByEmail, findPublicUserById } from '../db/queries';
import { hashPassword, comparePassword, signToken, toPublicUser } from '../utils/auth';
import { conflict, unauthorized, notFound } from '../utils/errors';

const router = Router();

const registerSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).max(100).trim(),
  neighborhood: z.string().min(1).max(100).trim(),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

router.post('/register', validateBody(registerSchema), (req, res, next) => {
  const { email, password, name, neighborhood } = req.body;

  const existing = findUserByEmail.get(email);
  if (existing) {
    return next(conflict('Email already registered'));
  }

  const passwordHash = hashPassword(password);
  const user = createUser.get(email, passwordHash, name, neighborhood, 'user');
  if (!user) {
    return next(new Error('Failed to create user'));
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user: toPublicUser(user) });
});

router.post('/login', validateBody(loginSchema), (req, res, next) => {
  const { email, password } = req.body;

  const user = findUserByEmail.get(email);
  if (!user || !comparePassword(password, user.password_hash)) {
    return next(unauthorized('Invalid email or password'));
  }

  if (user.is_suspended) {
    return next(unauthorized('Account suspended. Contact an administrator.'));
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.json({ token, user: toPublicUser(user) });
});

router.get('/me', requireAuth, (req, res, next) => {
  const user = findPublicUserById.get(req.user!.userId);
  if (!user) {
    return next(notFound('User not found'));
  }
  res.json({ user });
});

export default router;
