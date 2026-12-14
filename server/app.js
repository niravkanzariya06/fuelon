import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import env from './config/env.js';
import { getDbStatus } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import researchRoutes from './routes/researchRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import exportRoutes from './routes/exportRoutes.js';
import whatsappRoutes from './routes/whatsappRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const app = express();

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, '');
    if (env.allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

// Security & HTTP middleware
app.use(helmet());
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      if (
        req.originalUrl.startsWith('/api/whatsapp/webhook') ||
        req.originalUrl.startsWith('/whatsapp/webhook')
      ) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Normalize API requests if client base URL omitted the /api suffix
app.use((req, _res, next) => {
  if (/^\/(auth|research|companies|export|whatsapp|dashboard|health)(\/|$)/.test(req.url)) {
    req.url = `/api${req.url}`;
  }
  next();
});

// Baseline API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
  },
});

app.use('/api', apiLimiter);

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'CompanyIQ API',
    environment: env.nodeEnv,
    database: getDbStatus(),
    timestamp: new Date().toISOString(),
  });
});

// Core API routes
app.use('/api/auth', authRoutes);
app.use('/api/research', researchRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 404 & centralized error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
