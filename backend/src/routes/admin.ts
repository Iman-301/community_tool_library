import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate';
import { requireAuth, requireAdmin } from '../middleware/auth';
import {
  listUsers,
  setUserSuspended,
  findPublicUserById,
  findToolById,
  deleteTool,
  findOverdueRequests,
  searchTools,
} from '../db/queries';
import { notFound, badRequest } from '../utils/errors';

const router = Router();

// All admin routes require auth + admin role
router.use(requireAuth, requireAdmin);

// GET /api/admin/users
router.get('/users', (_req, res) => {
  const users = listUsers.all();
  res.json({ users });
});

const suspendSchema = z.object({
  suspended: z.boolean(),
});

// PATCH /api/admin/users/:id/suspend
router.patch('/users/:id/suspend', validateBody(suspendSchema), (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('User not found'));

  const user = findPublicUserById.get(id);
  if (!user) return next(notFound('User not found'));

  if (user.id === req.user!.userId) {
    return next(badRequest('Cannot suspend your own account'));
  }

  if (user.role === 'admin') {
    return next(badRequest('Cannot suspend another admin'));
  }

  setUserSuspended.run(req.body.suspended ? 1 : 0, id);
  const updated = findPublicUserById.get(id);
  res.json({ user: updated });
});

// GET /api/admin/tools - all tools including from suspended users
router.get('/tools', (_req, res) => {
  const tools = searchTools({});
  res.json({ tools });
});

// DELETE /api/admin/tools/:id
router.delete('/tools/:id', (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Tool not found'));

  const tool = findToolById.get(id);
  if (!tool) return next(notFound('Tool not found'));

  deleteTool.run(id);
  res.status(204).send();
});

// GET /api/admin/overdue
router.get('/overdue', (_req, res) => {
  const requests = findOverdueRequests.all();
  res.json({ requests });
});

export default router;
