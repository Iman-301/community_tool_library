import './setup';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app';

describe('Authentication', () => {
  const testUser = {
    email: 'auth-test@example.com',
    password: 'password123',
    name: 'Auth Test User',
    neighborhood: 'Testville',
  };

  describe('POST /api/auth/register', () => {
    it('creates a new user and returns a JWT', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);

      expect(res.body.token).toBeDefined();
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toMatchObject({
        email: testUser.email,
        name: testUser.name,
        neighborhood: testUser.neighborhood,
        role: 'user',
      });
      // password_hash must not be exposed
      expect(res.body.user.password_hash).toBeUndefined();
    });

    it('rejects duplicate email registration', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);

      expect(res.body.error).toBe('Email already registered');
    });

    it('rejects invalid email format', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'not-an-email' })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });

    it('rejects password shorter than 8 characters', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...testUser, email: 'short-pw@example.com', password: '1234567' })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns a JWT for valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe(testUser.email);
    });

    it('rejects wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: 'wrongpassword' })
        .expect(401);

      expect(res.body.error).toBe('Invalid email or password');
    });

    it('rejects non-existent email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'password123' })
        .expect(401);

      expect(res.body.error).toBe('Invalid email or password');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns current user with valid token', async () => {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: testUser.email, password: testUser.password });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.token}`)
        .expect(200);

      expect(res.body.user.email).toBe(testUser.email);
    });

    it('rejects request without token', async () => {
      await request(app)
        .get('/api/auth/me')
        .expect(401);
    });

    it('rejects request with invalid token', async () => {
      await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);
    });
  });
});
