import express from 'express';
import { 
  getAllStaff, 
  getStaffById, 
  updateStaff, 
  deleteStaff 
} from '../controllers/staffController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * 👔 Administrative Routes
 * Mounted at /api/staff
 */
router.get('/', authenticateToken, getAllStaff);
router.get('/:id', authenticateToken, getStaffById);
router.put('/:id', authenticateToken, updateStaff);
router.delete('/:id', authenticateToken, deleteStaff);

export default router;