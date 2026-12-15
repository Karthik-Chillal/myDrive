import { uploadLimiter } from '../middleware/rateLimiter.js';
import { requireUploadFolder } from '../middleware/folderAccess.js';
import { Router } from 'express';
import {
  deleteFile,
  uploadFile,
  downloadFile,
  viewFile,
} from '../controllers/fileController.js';
import verifyToken from '../middleware/authMiddleware.js';
import fileUpload from 'express-fileupload';
const fileRouter = Router();
fileRouter.post(
  '/:id/upload',
  verifyToken,
  uploadLimiter,
  requireUploadFolder,
  fileUpload({ limits: { fileSize: 1 * 1024 * 1024 * 1024 } }),
  uploadFile
);
fileRouter.delete('/:id/delete', verifyToken, deleteFile);
fileRouter.get('/:id/download', verifyToken, downloadFile);
fileRouter.get('/:id/view', verifyToken, viewFile);
export { fileRouter };
