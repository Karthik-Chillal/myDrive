import { rateLimit } from 'express-rate-limit';

const minute = 60_000;
const byUser = { keyGenerator: (req) => req.userId };

function limiter(limit, windowMs, options = {}) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
    ...options,
  });
}

export const apiLimiter = limiter(300, minute);
export const loginLimiter = limiter(5, 15 * minute, {
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed login attempts. Please try again later.' },
});
export const registrationLimiter = limiter(5, 60 * minute);
export const refreshLimiter = limiter(30, 15 * minute);
export const uploadLimiter = limiter(20, 10 * minute, byUser);
export const searchLimiter = limiter(60, minute, byUser);
