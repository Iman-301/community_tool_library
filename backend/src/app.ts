import express from 'express';
import cors from 'cors';
import { config } from './utils/config';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/auth';
import toolsRoutes from './routes/tools';
import requestsRoutes from './routes/requests';
import ratingsRoutes from './routes/ratings';
import usersRoutes from './routes/users';
import adminRoutes from './routes/admin';

const app = express();

app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/tools', toolsRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/ratings', ratingsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

export default app;
