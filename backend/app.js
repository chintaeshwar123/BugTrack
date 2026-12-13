import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import issueRoutes from './routes/issues.js';
import User from './models/User.js';
import { auth, wrap } from './middleware/auth.js';

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins
  })
);
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/issues', issueRoutes);

app.get(
  '/api/users',
  auth,
  wrap(async (req, res) => {
    const users = await User.find().select('name').sort('name').limit(500);
    res.json(users);
  })
);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use((err, req, res, next) => {
  const status =
    err.status ||
    (err.code === 11000
      ? 409
      : err.name === 'ValidationError' || err.name === 'CastError'
        ? 400
        : 500);

  const message =
    status === 500
      ? 'Internal server error'
      : err.code === 11000
        ? 'Email already registered'
        : err.message;

  res.status(status).json({ message });
});

export default app;
