import { searchLimiter } from '../middleware/rateLimiter.js';
import { Router } from 'express';
import verifyToken from '../middleware/authMiddleware.js';
import { search } from '../controllers/searchController.js';
const searchRouter = Router();

searchRouter.get('/:folderId/search', verifyToken, searchLimiter, search);

export default searchRouter;
