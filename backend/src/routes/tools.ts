import { Router } from 'express';
import { z } from 'zod';
import { validateBody, validateQuery } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import {
  createTool,
  findToolById,
  findToolsByOwner,
  updateTool,
  deleteTool,
  searchTools,
  getDistinctCategories,
  getDistinctNeighborhoods,
} from '../db/queries';
import { notFound, forbidden } from '../utils/errors';

const router = Router();

const conditionEnum = z.enum(['excellent', 'good', 'fair', 'poor']);

const toolSchema = z.object({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).trim().nullable().optional(),
  category: z.string().min(1).max(100).trim(),
  condition: conditionEnum,
  neighborhood: z.string().min(1).max(100).trim(),
  deposit: z.number().min(0).nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  is_available: z.boolean().optional(),
});

const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  neighborhood: z.string().optional(),
  condition: conditionEnum.optional(),
  availableOnly: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  limit: z
    .string()
    .optional()
    .transform((v) => (v ? Math.min(Math.max(parseInt(v, 10) || 12, 1), 100) : 12)),
  offset: z
    .string()
    .optional()
    .transform((v) => (v ? Math.max(parseInt(v, 10) || 0, 0) : 0)),
});

// GET /api/tools - search/list tools
router.get('/', requireAuth, validateQuery(searchSchema), (req, res) => {
  const { q, category, neighborhood, condition, availableOnly, limit, offset } = req.query as unknown as {
    q?: string;
    category?: string;
    neighborhood?: string;
    condition?: string;
    availableOnly?: boolean;
    limit?: number;
    offset?: number;
  };

  const result = searchTools({
    q,
    category,
    neighborhood,
    condition,
    availableOnly,
    excludeOwnerId: req.user!.userId,
    limit,
    offset,
  });

  res.json({ tools: result.tools, total: result.total });
});

// GET /api/tools/meta - categories & neighborhoods for filters
router.get('/meta', requireAuth, (_req, res) => {
  const categories = getDistinctCategories.all().map((r) => r.category);
  const neighborhoods = getDistinctNeighborhoods.all().map((r) => r.neighborhood);
  res.json({ categories, neighborhoods });
});

// GET /api/tools/mine - current user's tools
router.get('/mine', requireAuth, (req, res) => {
  const tools = findToolsByOwner.all(req.user!.userId);
  res.json({ tools });
});

// GET /api/tools/:id
router.get('/:id', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Tool not found'));

  const tool = findToolById.get(id);
  if (!tool) return next(notFound('Tool not found'));

  res.json({ tool });
});

// POST /api/tools - create tool
router.post('/', requireAuth, validateBody(toolSchema), (req, res) => {
  const { name, description, category, condition, neighborhood, deposit, image_url } = req.body;

  const tool = createTool.get(
    req.user!.userId,
    name,
    description ?? null,
    category,
    condition,
    neighborhood,
    deposit ?? null,
    image_url ?? null
  );

  res.status(201).json({ tool });
});

// PUT /api/tools/:id - update tool (owner only)
router.put('/:id', requireAuth, validateBody(toolSchema), (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Tool not found'));

  const existing = findToolById.get(id);
  if (!existing) return next(notFound('Tool not found'));

  if (existing.owner_id !== req.user!.userId && req.user!.role !== 'admin') {
    return next(forbidden('You do not own this tool'));
  }

  const { name, description, category, condition, neighborhood, deposit, image_url, is_available } = req.body;

  const updated = updateTool.get(
    name,
    description ?? null,
    category,
    condition,
    neighborhood,
    deposit ?? null,
    image_url ?? null,
    is_available === undefined ? existing.is_available : is_available ? 1 : 0,
    id
  );

  res.json({ tool: updated });
});

// DELETE /api/tools/:id - delete tool (owner or admin)
router.delete('/:id', requireAuth, (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return next(notFound('Tool not found'));

  const existing = findToolById.get(id);
  if (!existing) return next(notFound('Tool not found'));

  if (existing.owner_id !== req.user!.userId && req.user!.role !== 'admin') {
    return next(forbidden('You do not own this tool'));
  }

  deleteTool.run(id);
  res.status(204).send();
});

export default router;
