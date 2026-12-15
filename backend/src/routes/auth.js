import {
  loginLimiter,
  registrationLimiter,
  refreshLimiter,
} from '../middleware/rateLimiter.js';
import express from 'express';
import {
  register,
  login,
  logout,
  refresh,
} from '../controllers/authController.js';

const authRouter = express.Router();

authRouter.post('/register', registrationLimiter, register);
authRouter.post('/login', loginLimiter, login);
authRouter.post('/refresh', refreshLimiter, refresh);
authRouter.post('/logout', logout);
export default authRouter;
