import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import {
  findBorrowRequestById,
  findRatingByRequestAndRater,
  findRatingsForUser,
  createRatingTx,
} from '../db/queries';
import { notFound, forbidden, badRequest, conflict } from '../utils/errors';

const router = Router();

const ratingSchema = z.object({
  request_id: z.number().int().positive(),
  stars: z.number().int().min(1).max(5),
  comment: z.string().max(1000).trim().nullable().optional(),
});

// POST /api/ratings - rate the other party after a completed borrow
router.post('/', requireAuth, validateBody(ratingSchema), (req, res, next) => {
  const { request_id, stars, comment } = req.body;
  const raterId = req.user!.userId;

  const request = findBorrowRequestById.get(request_id);
  if (!request) return next(notFound('Borrow request not found'));

  if (request.status !== 'returned') {
    return next(badRequest('Can only rate after the tool has been returned'));
  }

  // Determine ratee: must be one of the two parties
  let rateeId: number;
  if (raterId === request.borrower_id) {
    rateeId = request.owner_id;
  } else if (raterId === request.owner_id) {
    rateeId = request.borrower_id;
  } else {
    return next(forbidden('You were not part of this borrow request'));
  }

  // Check for existing rating
  const existing = findRatingByRequestAndRater.get(request_id, raterId);
  if (existing) {
    return next(conflict('You have already rated this transaction'));
  }

  const rating = createRatingTx(request_id, raterId, rateeId, stars, comment ?? null);

  res.status(201).json({ rating });
});

// GET /api/ratings/user/:id - get ratings received by a user
router.get('/user/:id', requireAuth, (req, res, next) => {
  const userId = parseInt(req.params.id, 10);
  if (isNaN(userId)) return next(notFound('User not found'));

  const ratings = findRatingsForUser.all(userId);
  res.json({ ratings });
});

export default router;
