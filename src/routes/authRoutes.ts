import { Router } from 'express';
import { 
  login, 
  register, 
  logout,
  getProfile,          // 🚀 Added import
  updateProfileImage   // 🚀 Added import
} from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { upload } from '../config/cloudinary.js';

const router = Router();

/**
 * 🔐 ACCESS CONTROL
 * @route   POST /api/auth/login
 */
router.post('/login', login);

/**
 * @route   POST /api/auth/logout
 */
router.post('/logout', logout);

/**
 * 📝 IDENTITY CREATION
 * @route   POST /api/auth/register
 * @desc    Unified registration for Patients, Doctors, and Staff
 */
router.post(
  '/register', 
  upload.single('avatar'), 
  register
);

/**
 * 👤 PERSONAL ACCOUNT (Identity Sync)
 * These routes fix the 404 errors in the Sidebar and Navbar.
 */
router.get('/profile', authenticateToken, getProfile);

router.post(
  '/update-avatar', 
  authenticateToken, 
  upload.single('avatar'), 
  updateProfileImage
);

export default router;