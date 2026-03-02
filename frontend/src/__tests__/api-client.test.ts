import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setToken, getToken, ApiClientError } from '../api/client';

describe('API Client: token management', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores and retrieves a token', () => {
    expect(getToken()).toBeNull();
    setToken('abc123');
    expect(getToken()).toBe('abc123');
  });

  it('clears token when set to null', () => {
    setToken('abc123');
    setToken(null);
    expect(getToken()).toBeNull();
  });
});

describe('API Client: request handling', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  it('includes Authorization header when token is set', async () => {
    setToken('test-jwt-token');

    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Record<string, string>;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ user: { id: 1 } }),
      });
    });

    // Dynamically import to use the mocked fetch
    const { auth } = await import('../api/client');
    await auth.me();

    expect(capturedHeaders['Authorization']).toBe('Bearer test-jwt-token');
  });

  it('does not include Authorization header without token', async () => {
    localStorage.clear();

    let capturedHeaders: Record<string, string> = {};
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Record<string, string>;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ token: 'x', user: {} }),
      });
    });

    const { auth } = await import('../api/client');
    await auth.login({ email: 'a@b.com', password: 'pass' });

    expect(capturedHeaders['Authorization']).toBeUndefined();
  });

  it('throws ApiClientError on non-ok response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: () => Promise.resolve({ error: 'Invalid token' }),
    });

    const { auth } = await import('../api/client');

    try {
      await auth.me();
      expect.fail('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(401);
      expect(apiErr.message).toBe('Invalid token');
    }
  });

  it('handles 204 No Content responses', async () => {
    setToken('test-token');

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.reject(new Error('no body')),
    });

    const { tools } = await import('../api/client');
    const result = await tools.delete(1);

    expect(result).toBeUndefined();
  });
});

describe('API Client: tools.search query string building', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  it('builds correct query string from search params', async () => {
    setToken('tok');

    let capturedUrl = '';
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ tools: [] }),
      });
    });

    const { tools } = await import('../api/client');
    await tools.search({ q: 'drill', category: 'Power Tools', availableOnly: true });

    expect(capturedUrl).toContain('q=drill');
    expect(capturedUrl).toContain('category=Power+Tools');
    expect(capturedUrl).toContain('availableOnly=true');
    // neighborhood and condition should not appear
    expect(capturedUrl).not.toContain('neighborhood=');
    expect(capturedUrl).not.toContain('condition=');
  });

  it('sends no query string when params are empty', async () => {
    setToken('tok');

    let capturedUrl = '';
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ tools: [], total: 0 }),
      });
    });

    const { tools } = await import('../api/client');
    await tools.search({});

    expect(capturedUrl).not.toContain('?');
  });

  it('includes limit and offset in query string for pagination', async () => {
    setToken('tok');

    let capturedUrl = '';
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ tools: [], total: 0 }),
      });
    });

    const { tools } = await import('../api/client');
    await tools.search({ limit: 12, offset: 24 });

    expect(capturedUrl).toContain('limit=12');
    expect(capturedUrl).toContain('offset=24');
  });

  it('omits limit and offset when not provided', async () => {
    setToken('tok');

    let capturedUrl = '';
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ tools: [], total: 0 }),
      });
    });

    const { tools } = await import('../api/client');
    await tools.search({ q: 'drill' });

    expect(capturedUrl).not.toContain('limit=');
    expect(capturedUrl).not.toContain('offset=');
    expect(capturedUrl).toContain('q=drill');
  });
});
