import { redis } from './config/redis.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import authRouter from './routes/auth.js';
import protectedRoute from './routes/protectedRoutes.js';
import connectDB from './config/db.js';
import { fileRouter } from './routes/fileRouter.js';
import folderRouter from './routes/folderRouter.js';
import cookieParser from 'cookie-parser';
import searchRouter from './routes/searchRoutes.js';

const app = express();
// Trust only the nearest proxy on Render, before applying IP rate limits.
if (process.env.RENDER === 'true') app.set('trust proxy', 1);

app.use(
  cors({
    origin:
      process.env.CLIENT_URL ||
      (process.env.NODE_ENV === 'production' ? false : 'http://localhost:5173'),
    credentials: true,
  })
);
app.use(apiLimiter);
app.use(cookieParser());

// Connect to Database
if (process.env.NODE_ENV !== 'test') {
  connectDB();
  if (process.env.REDIS_URL) {
    redis.connect().catch(() => console.warn('Redis connection failed'));
  } else {
    console.log('Redis disabled (REDIS_URL missing), using MongoDB');
  }
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/auth', authRouter);
app.use('/protected', protectedRoute);
app.use('/files', fileRouter);
app.use('/folders', folderRouter);
app.use('/search', searchRouter);
app.get('/', (req, res) => {
  res.send('backend');
});

if (process.env.NODE_ENV !== 'test') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export { app };
