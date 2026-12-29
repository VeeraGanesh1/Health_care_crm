import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDB } from './config/db.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import leadRoutes from './routes/leads.js';
import demoRoutes from './routes/demos.js';
import activityRoutes from './routes/activity.js';
import performanceRoutes from './routes/performance.js';
import reportRoutes from './routes/reports.js';
import techTeamRoutes from './routes/techTeam.js';
import notificationRoutes from './routes/notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const normalizeOrigin = (value) => {
  const cleaned = String(value || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (!cleaned) return '';
  try {
    return new URL(cleaned).origin.toLowerCase();
  } catch {
    return cleaned.toLowerCase();
  }
};

const buildAllowedOrigins = () => {
  const configured = (process.env.CROSS_ORIGIN || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const devOrigins =
    process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000'];

  return [...new Set([...configured, ...devOrigins])];
};

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = buildAllowedOrigins();

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = normalizeOrigin(origin);
    if (allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    console.warn(`[CORS] Blocked origin: ${normalized} | Allowed origins: ${allowedOrigins.join(', ') || '(none)'}`);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204
};

// CORS middleware runs before all routes and handles OPTIONS preflight requests
app.use(cors(corsOptions));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.status(200).json({
    message: 'Health Care CRM API is running',
    status: 'OK'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/demos', demoRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/admin', userRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/tech-team', techTeamRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]', reason instanceof Error ? reason.message : reason);
});

process.on('uncaughtException', (err) => {
  console.error('[UncaughtException]', err.message);
  process.exit(1);
});

export const startServer = async () => {
  try {
    await initDB();

    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`[Config] NODE_ENV: ${process.env.NODE_ENV || '(unset)'}`);
      console.log(`[Config] JWT_SECRET configured: ${Boolean(process.env.JWT_SECRET)}`);
      console.log(`[CORS] CROSS_ORIGIN raw set: ${Boolean(process.env.CROSS_ORIGIN && process.env.CROSS_ORIGIN.trim())}`);
      console.log(`[CORS] Allowed origins: ${allowedOrigins.join(', ') || '(none)'}`);
    });
    return server;
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

// Only start listening when executed directly (allows importing `app` in tests)
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  startServer();
}

export default app;
