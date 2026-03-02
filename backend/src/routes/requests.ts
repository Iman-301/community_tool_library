import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import {
  createBorrowRequest,
  findBorrowRequestById,
  findDetailedRequestById,
  findRequestsByBorrower,
  findRequestsByOwner,
  findOverdueRequests,
  updateRequestStatus,
  findToolById,
  findOverlappingApprovedRequest,
  approveRequestTx,
  returnRequestTx,
} from '../db/queries';
import { notFound, forbidden, badRequest, conflict } from '../utils/errors';

const router = Router();

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

const createRequestSchema = z
  .object({
    tool_id: z.number().int().positive(),
    start_date: dateStr,
    end_date: dateStr,
    message: z.string().max(1000).trim().nullable().optional(),
  })
  .refine((d) => d.start_date <= d.end_date, {
    message: 'start_date must be on or before end_date',
    path: ['end_date'],
  });

// GET /api/requests/outgoing - requests I made as borrower
router.get('/outgoing', requireAuth, (req, res) => {
  const requests = findRequestsByBorrower.all(req.user!.userId);
  res.json({ requests });
});

// GET /api/requests/incoming - requests for tools I own
router.get('/incoming', requireAuth, (req, res) => {
  const requests = findRequestsByOwner.all(req.user!.userId);
  res.json({ requests });
});

// GET /api/requests/overdue - overdue requests involving me
router.get('/overdue', requireAuth, (req, res) => {
  const all = findOverdueRequests.all();
  const userId = req.user!.userId;
  const mine = all.filter((r) => r.borrower_id === userId || r.owner_id === userId);
  res.json({ requests: mine });
});

// GET /api/requests/:id
router.get('/:id', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Request not found'));

  const request = findDetailedRequestById.get(id);
  if (!request) return next(notFound('Request not found'));

  const userId = req.user!.userId;
  if (request.borrower_id !== userId && request.owner_id !== userId && req.user!.role !== 'admin') {
    return next(forbidden('Not authorized to view this request'));
  }

  res.json({ request });
});

// POST /api/requests - create borrow request
router.post('/', requireAuth, validateBody(createRequestSchema), (req, res, next) => {
  const { tool_id, start_date, end_date, message } = req.body;
  const borrowerId = req.user!.userId;

  const tool = findToolById.get(tool_id);
  if (!tool) return next(notFound('Tool not found'));

  if (tool.owner_id === borrowerId) {
    return next(badRequest('Cannot borrow your own tool'));
  }

  // Check for overlapping approved requests
  const overlap = findOverlappingApprovedRequest.get(tool_id, start_date, end_date);
  if (overlap) {
    return next(conflict('Tool is already booked for part of that date range'));
  }

  const request = createBorrowRequest.get(
    tool_id,
    borrowerId,
    tool.owner_id,
    start_date,
    end_date,
    message ?? null
  );

  res.status(201).json({ request });
});

// POST /api/requests/:id/approve - owner approves
router.post('/:id/approve', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Request not found'));

  const request = findBorrowRequestById.get(id);
  if (!request) return next(notFound('Request not found'));

  if (request.owner_id !== req.user!.userId) {
    return next(forbidden('Only the tool owner can approve requests'));
  }

  if (request.status !== 'pending') {
    return next(badRequest(`Cannot approve a request with status "${request.status}"`));
  }

  // Verify no overlapping approved request snuck in
  const overlap = findOverlappingApprovedRequest.get(
    request.tool_id,
    request.start_date,
    request.end_date
  );
  if (overlap) {
    return next(conflict('Another request is already approved for this date range'));
  }

  approveRequestTx(id, request.tool_id);

  const updated = findDetailedRequestById.get(id);
  res.json({ request: updated });
});

// POST /api/requests/:id/reject - owner rejects
router.post('/:id/reject', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Request not found'));

  const request = findBorrowRequestById.get(id);
  if (!request) return next(notFound('Request not found'));

  if (request.owner_id !== req.user!.userId) {
    return next(forbidden('Only the tool owner can reject requests'));
  }

  if (request.status !== 'pending') {
    return next(badRequest(`Cannot reject a request with status "${request.status}"`));
  }

  updateRequestStatus.run('rejected', id);
  const updated = findDetailedRequestById.get(id);
  res.json({ request: updated });
});

// POST /api/requests/:id/cancel - borrower cancels pending request
router.post('/:id/cancel', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Request not found'));

  const request = findBorrowRequestById.get(id);
  if (!request) return next(notFound('Request not found'));

  if (request.borrower_id !== req.user!.userId) {
    return next(forbidden('Only the borrower can cancel this request'));
  }

  if (request.status !== 'pending') {
    return next(badRequest(`Cannot cancel a request with status "${request.status}"`));
  }

  updateRequestStatus.run('cancelled', id);
  const updated = findDetailedRequestById.get(id);
  res.json({ request: updated });
});

// POST /api/requests/:id/return - owner marks as returned
router.post('/:id/return', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Request not found'));

  const request = findBorrowRequestById.get(id);
  if (!request) return next(notFound('Request not found'));

  if (request.owner_id !== req.user!.userId) {
    return next(forbidden('Only the tool owner can mark as returned'));
  }

  if (request.status !== 'approved') {
    return next(badRequest(`Cannot mark as returned a request with status "${request.status}"`));
  }

  returnRequestTx(id, request.tool_id);
  const updated = findDetailedRequestById.get(id);
  res.json({ request: updated });
});

export default router;
