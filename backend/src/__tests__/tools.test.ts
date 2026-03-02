import './setup';
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';

describe('Tools', () => {
  let aliceToken: string;
  let bobToken: string;

  beforeAll(async () => {
    // Create two users
    const aliceRes = await request(app)
      .post('/api/auth/register')
      .send({ email: 'alice-tools@example.com', password: 'password123', name: 'Alice', neighborhood: 'Riverside' });
    aliceToken = aliceRes.body.token;

    const bobRes = await request(app)
      .post('/api/auth/register')
      .send({ email: 'bob-tools@example.com', password: 'password123', name: 'Bob', neighborhood: 'Oak Hill' });
    bobToken = bobRes.body.token;
  });

  describe('POST /api/tools', () => {
    it('creates a tool for the authenticated user', async () => {
      const res = await request(app)
        .post('/api/tools')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          name: 'Test Drill',
          description: 'A test drill',
          category: 'Power Tools',
          condition: 'excellent',
          neighborhood: 'Riverside',
          deposit: 20,
        })
        .expect(201);

      expect(res.body.tool).toMatchObject({
        name: 'Test Drill',
        category: 'Power Tools',
        condition: 'excellent',
        neighborhood: 'Riverside',
        deposit: 20,
        is_available: 1,
      });
      expect(res.body.tool.id).toBeDefined();
    });

    it('rejects tool creation without auth', async () => {
      await request(app)
        .post('/api/tools')
        .send({ name: 'Hammer', category: 'Hand Tools', condition: 'good', neighborhood: 'X' })
        .expect(401);
    });

    it('rejects invalid condition value', async () => {
      await request(app)
        .post('/api/tools')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Hammer', category: 'Hand Tools', condition: 'broken', neighborhood: 'X' })
        .expect(400);
    });
  });

  describe('GET /api/tools (search)', () => {
    beforeAll(async () => {
      // Create a second tool in a different category
      await request(app)
        .post('/api/tools')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Shovel', category: 'Outdoor', condition: 'good', neighborhood: 'Riverside' });
    });

    it('returns tools excluding own listings with total count', async () => {
      const res = await request(app)
        .get('/api/tools')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(res.body.tools.length).toBeGreaterThanOrEqual(2);
      expect(res.body.total).toBeGreaterThanOrEqual(2);
      // Bob should not see his own tools (he has none), but all of Alice's
      res.body.tools.forEach((t: { owner_name: string }) => {
        expect(t.owner_name).toBe('Alice');
      });
    });

    it('filters by category', async () => {
      const res = await request(app)
        .get('/api/tools?category=Outdoor')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      res.body.tools.forEach((t: { category: string }) => {
        expect(t.category).toBe('Outdoor');
      });
    });

    it('searches by keyword', async () => {
      const res = await request(app)
        .get('/api/tools?q=drill')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(res.body.tools.length).toBeGreaterThanOrEqual(1);
      expect(res.body.tools[0].name.toLowerCase()).toContain('drill');
    });
  });

  describe('GET /api/tools (pagination)', () => {
    beforeAll(async () => {
      // Create enough tools to test pagination (already have 2, add more)
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/tools')
          .set('Authorization', `Bearer ${aliceToken}`)
          .send({ name: `Paginated Tool ${i}`, category: 'Hand Tools', condition: 'good', neighborhood: 'Riverside' });
      }
    });

    it('respects limit parameter', async () => {
      const res = await request(app)
        .get('/api/tools?limit=2')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(res.body.tools.length).toBe(2);
      expect(res.body.total).toBeGreaterThan(2);
    });

    it('respects offset parameter', async () => {
      const firstPage = await request(app)
        .get('/api/tools?limit=2&offset=0')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      const secondPage = await request(app)
        .get('/api/tools?limit=2&offset=2')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(firstPage.body.tools.length).toBe(2);
      expect(secondPage.body.tools.length).toBe(2);
      // Pages should not overlap
      const firstIds = firstPage.body.tools.map((t: { id: number }) => t.id);
      const secondIds = secondPage.body.tools.map((t: { id: number }) => t.id);
      expect(firstIds.every((id: number) => !secondIds.includes(id))).toBe(true);
      // Total should be consistent across pages
      expect(firstPage.body.total).toBe(secondPage.body.total);
    });

    it('defaults to 12 results without limit param', async () => {
      const res = await request(app)
        .get('/api/tools')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      // We have fewer than 12 tools total, so all should be returned
      expect(res.body.tools.length).toBe(res.body.total);
      expect(res.body.tools.length).toBeLessThanOrEqual(12);
    });

    it('combines filters with pagination', async () => {
      const res = await request(app)
        .get('/api/tools?category=Hand%20Tools&limit=2&offset=0')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(res.body.tools.length).toBeLessThanOrEqual(2);
      res.body.tools.forEach((t: { category: string }) => {
        expect(t.category).toBe('Hand Tools');
      });
      // Total only reflects matching items, not all tools
      expect(res.body.total).toBeGreaterThanOrEqual(res.body.tools.length);
    });

    it('returns empty list for offset past total', async () => {
      const res = await request(app)
        .get('/api/tools?offset=9999')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);

      expect(res.body.tools.length).toBe(0);
      expect(res.body.total).toBeGreaterThan(0);
    });
  });

  describe('DELETE /api/tools/:id', () => {
    it('prevents non-owner from deleting', async () => {
      // Alice creates a tool
      const createRes = await request(app)
        .post('/api/tools')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Temp Tool', category: 'Other', condition: 'fair', neighborhood: 'X' });

      const toolId = createRes.body.tool.id;

      // Bob tries to delete it
      const res = await request(app)
        .delete(`/api/tools/${toolId}`)
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(403);

      expect(res.body.error).toBe('You do not own this tool');
    });
  });
});
