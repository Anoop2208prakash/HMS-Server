import { Router } from 'express';
import { userController } from '../controllers/userController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js'; // 📸 Added Multer middleware

const router = Router();

/**
 * 👤 USER IDENTITY ROUTES
 * Base Path: /api/users
 */

// Fetch the authenticated user's profile
router.get('/me', authenticateToken, userController.getMe);

// Update textual profile data (name, bio, etc.)
router.put('/me', authenticateToken, userController.updateMe);

/**
 * 📤 CLINICAL ASSET UPLOAD
 * Processes the profile picture upload.
 * 'avatar' must match the key used in the Frontend's FormData.append('avatar', file)
 */
router.post(
  '/upload-avatar', 
  authenticateToken, 
  upload.single('avatar'), 
  userController.uploadAvatar
);

export default router;