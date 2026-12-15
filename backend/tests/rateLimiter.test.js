import { afterEach, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  apiLimiter,
  loginLimiter,
  registrationLimiter,
  refreshLimiter,
  uploadLimiter,
  searchLimiter,
} from '../src/middleware/rateLimiter.js';

afterEach(() => vi.useRealTimers());

it.each([
  ['general', apiLimiter, 300, 60],
  ['login', loginLimiter, 5, 900],
  ['registration', registrationLimiter, 5, 3600],
  ['refresh', refreshLimiter, 30, 900],
  ['upload', uploadLimiter, 20, 600],
  ['search', searchLimiter, 60, 60],
])(
  '%s enforces the quota and resets after its window',
  async (name, middleware, limit, seconds) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const app = express();
    app.use((req, res, next) => {
      req.userId = req.query.user;
      next();
    });
    app.use(middleware);
    app.use((req, res) => res.sendStatus(req.query.fail ? 401 : 200));
    const login = name === 'login';
    const send = (user = 'first') =>
      request(app)
        .get('/')
        .query({ user, ...(login && { fail: 1 }) });
    if (login) await request(app).get('/?user=first').expect(200);
    for (let i = 0; i < limit; i++) {
      await send().expect(login ? 401 : 200);
    }
    const blocked = await send().expect(429);
    expect(blocked.headers['retry-after']).toBe(String(seconds));
    expect(blocked.headers.ratelimit).toBeDefined();
    await send('second').expect(
      name === 'upload' || name === 'search' ? 200 : 429
    );
    vi.advanceTimersByTime(seconds * 1000 + 1);
    await send().expect(login ? 401 : 200);
  }
);
