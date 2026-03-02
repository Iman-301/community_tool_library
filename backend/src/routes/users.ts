import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { findPublicUserById, findRatingsForUser, findToolsByOwner } from '../db/queries';
import { notFound } from '../utils/errors';

const router = Router();

// GET /api/users/:id - public profile
router.get('/:id', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('User not found'));

  const user = findPublicUserById.get(id);
  if (!user) return next(notFound('User not found'));

  const ratings = findRatingsForUser.all(id);
  const tools = findToolsByOwner.all(id);

  res.json({ user, ratings, tools });
});

export default router;
