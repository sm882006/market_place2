import { updateAtlasIP } from "./utils/updateAtlasIP.js";
import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';

import { setupSocketHandlers } from './sockets/chatSocket.js';
import { logger, requestLogger, errorHandler } from './utils/logger.js';
import { startExpiryJob } from './utils/expiryJob.js';
import { SECRET_KEY } from './middleware/auth.js';

// Route imports
import authRouter from './routes/auth.js';
import userRouter from './routes/user.js';
import productsRouter from './routes/products.js';
import rentalsRouter from './routes/rentals.js';
import ordersRouter from './routes/orders.js';
import lostfoundRouter from './routes/lostfound.js';
import chatsRouter from './routes/chats.js';
import notificationsRouter from './routes/notifications.js';
import wishlistRouter from './routes/wishlist.js';
import reviewsRouter from './routes/reviews.js';
import reportsRouter from './routes/reports.js';
import adminRouter from './routes/admin.js';

import mongoose from 'mongoose';
import { isSignupEmailConfigured } from './utils/signupEmail.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5001;

// Allowed CORS origins (comma-separated in CLIENT_ORIGIN)
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
};

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
});

setupSocketHandlers(io);

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: corsOrigin,
  credentials: true,
  exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Limit', 'X-Has-More'],
}));
app.use(requestLogger);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Rate limiting (per verified user when Authorization header is present, otherwise per IP)
const API_RATE_LIMIT = Number(process.env.RATE_LIMIT_MAX) || 1000;
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: API_RATE_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], SECRET_KEY);
        const userId = decoded.id || decoded._id;
        if (userId) return `user:${userId}`;
      } catch {
        // Invalid token falls back to IP-based limiting
      }
    }
    return ipKeyGenerator(req.ip);
  },
  message: { message: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again later.' },
});

app.use('/api', apiLimiter);
app.use(
  [
    '/api/login',
    '/api/signup',
    '/api/register',
    '/api/auth/login',
    '/api/auth/signup',
    '/api/auth/register',
    '/api/auth/send-otp',
    '/api/auth/verify-otp',
    '/api/auth/verify-signup-otp',
  ],
  authLimiter
);

// Attach Socket.io to req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Mount Routes
app.use('/api', authRouter); // Supports /api/signup, /api/login, /api/profile
app.use('/api/auth', authRouter); // Supports /api/auth/register, /api/auth/verify-otp, etc.
app.use('/api/user', userRouter);
app.use('/api/products', productsRouter);
app.use('/api/rents', rentalsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/lostfound', lostfoundRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/wishlist', wishlistRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/admin', adminRouter);

// Health check
app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

// Serve frontend build if exists
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
    const indexPath = path.join(distPath, 'index.html');
    return res.sendFile(indexPath, (err) => {
      if (err) next();
    });
  }
  next();
});

// Central error handler (no stack traces in production)
app.use(errorHandler);

// Connect to DB and start server
// const startServer = async () => {
//   await connectDB();

//   server.listen(PORT, () => {
//     console.log(`\n==================================================`);
//     console.log(`🚀 MarketPICT / CampusCart Backend Active`);
//     console.log(`📡 Server running on http://localhost:${PORT}`);
//     console.log(`⚡ Socket.io enabled for real-time chat & notifications`);
//     console.log(`🗄️ Connected to MongoDB (Mongoose schemas)`);
//     console.log(`==================================================\n`);
//   });
// };

// startServer().catch((error) => {
//   console.error('[Startup] Unable to start server:', error.message);
//   process.exitCode = 1;
// });

async function startServer() {
  try {
    if (!isSignupEmailConfigured()) {
      console.warn('[Startup] Email signup is disabled: set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env.');
    }
    if (process.env.ATLAS_AUTO_WHITELIST === 'true') {
      try {
        await updateAtlasIP();
      } catch (atlasErr) {
        console.warn(
          '[Atlas IP] Could not auto-whitelist IP (proceeding anyway):',
          atlasErr.response?.data?.detail || atlasErr.response?.data || atlasErr.message
        );
      }
    }

    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 30000
    });

    logger.info('MongoDB Connected Successfully');
    startExpiryJob();

    server.listen(PORT, () => {
      logger.info(`Backend server started on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(
      "Backend startup failed:",
      error.response?.data || error.message
    );
    process.exit(1);
  }
}

startServer();
