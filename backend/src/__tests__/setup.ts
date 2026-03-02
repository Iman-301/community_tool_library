import path from 'path';
import os from 'os';
import fs from 'fs';

// Point DATABASE_PATH to a unique temp file BEFORE any app modules load.
// This ensures each test run gets a fresh, isolated SQLite database.
const tmpDb = path.join(os.tmpdir(), `tool-library-test-${process.pid}-${Date.now()}.db`);
process.env.DATABASE_PATH = tmpDb;

// Ensure JWT_SECRET is set for tests
process.env.JWT_SECRET = 'test-secret-for-vitest';

import { afterAll } from 'vitest';

afterAll(() => {
  // Clean up temp database files
  for (const suffix of ['', '-shm', '-wal']) {
    const file = tmpDb + suffix;
    try { fs.unlinkSync(file); } catch { /* ignore */ }
  }
});
