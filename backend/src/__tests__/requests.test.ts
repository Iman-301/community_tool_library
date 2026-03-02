import './setup';
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../app';

describe('Borrow Request Flow', () => {
  let ownerToken: string;
  let borrowerToken: string;
  let toolId: number;

  beforeAll(async () => {
    // Create owner + borrower
    const ownerRes = await request(app)
      .post('/api/auth/register')
      .send({ email: 'owner-req@example.com', password: 'password123', name: 'Owner', neighborhood: 'Riverside' });
    ownerToken = ownerRes.body.token;

    const borrowerRes = await request(app)
      .post('/api/auth/register')
      .send({ email: 'borrower-req@example.com', password: 'password123', name: 'Borrower', neighborhood: 'Oak Hill' });
    borrowerToken = borrowerRes.body.token;

    // Owner creates a tool
    const toolRes = await request(app)
      .post('/api/tools')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Ladder', category: 'Ladders', condition: 'good', neighborhood: 'Riverside', deposit: 10 });
    toolId = toolRes.body.tool.id;
  });

  it('creates a borrow request', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ tool_id: toolId, start_date: '2026-06-01', end_date: '2026-06-05' })
      .expect(201);

    expect(res.body.request).toMatchObject({
      tool_id: toolId,
      status: 'pending',
      start_date: '2026-06-01',
      end_date: '2026-06-05',
    });
  });

  it('prevents borrowing own tool', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tool_id: toolId, start_date: '2026-07-01', end_date: '2026-07-05' })
      .expect(400);

    expect(res.body.error).toBe('Cannot borrow your own tool');
  });

  it('rejects invalid date range (end before start)', async () => {
    await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${borrowerToken}`)
      .send({ tool_id: toolId, start_date: '2026-06-10', end_date: '2026-06-05' })
      .expect(400);
  });

  describe('full lifecycle: approve → return → rate', () => {
    let requestId: number;

    it('owner approves the pending request', async () => {
      // Get the first pending request
      const incoming = await request(app)
        .get('/api/requests/incoming')
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      const pending = incoming.body.requests.find(
        (r: { status: string; tool_id: number }) => r.status === 'pending' && r.tool_id === toolId
      );
      expect(pending).toBeDefined();
      requestId = pending.id;

      const res = await request(app)
        .post(`/api/requests/${requestId}/approve`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.request.status).toBe('approved');
    });

    it('tool becomes unavailable after approval', async () => {
      const res = await request(app)
        .get(`/api/tools/${toolId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.tool.is_available).toBe(0);
    });

    it('prevents non-owner from marking returned', async () => {
      await request(app)
        .post(`/api/requests/${requestId}/return`)
        .set('Authorization', `Bearer ${borrowerToken}`)
        .expect(403);
    });

    it('owner marks as returned', async () => {
      const res = await request(app)
        .post(`/api/requests/${requestId}/return`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.request.status).toBe('returned');
      expect(res.body.request.returned_at).toBeTruthy();
    });

    it('tool becomes available again after return', async () => {
      const res = await request(app)
        .get(`/api/tools/${toolId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .expect(200);

      expect(res.body.tool.is_available).toBe(1);
    });

    it('borrower can rate the owner after return', async () => {
      const res = await request(app)
        .post('/api/ratings')
        .set('Authorization', `Bearer ${borrowerToken}`)
        .send({ request_id: requestId, stars: 5, comment: 'Great lender!' })
        .expect(201);

      expect(res.body.rating.stars).toBe(5);
    });

    it('prevents duplicate rating', async () => {
      const res = await request(app)
        .post('/api/ratings')
        .set('Authorization', `Bearer ${borrowerToken}`)
        .send({ request_id: requestId, stars: 3 })
        .expect(409);

      expect(res.body.error).toBe('You have already rated this transaction');
    });

    it('updates ratee average rating', async () => {
      // Owner got a 5-star rating from borrower
      const ownerLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'owner-req@example.com', password: 'password123' });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${ownerLogin.body.token}`)
        .expect(200);

      expect(res.body.user.avg_rating).toBe(5);
      expect(res.body.user.rating_count).toBe(1);
    });
  });
});
