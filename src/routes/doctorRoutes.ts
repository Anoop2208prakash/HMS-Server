import express from 'express';
import { 
  getAllDoctors, 
  getDoctorById, 
  updateDoctor, 
  updateDoctorSchedule,
  deleteDoctor // 🚀 FIXED: Moved from authController to doctorController
} from '../controllers/doctorController.js'; 
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * 🩺 Clinical Physician Routes
 * Mounted at /api/doctors
 */

// Fetch the entire medical directory
router.get('/', authenticateToken, getAllDoctors);

// Get specific physician credentials for the Edit form
router.get('/:id', authenticateToken, getDoctorById);

// Synchronize physician account and clinical profile updates
router.put('/:id', authenticateToken, updateDoctor);

// Manage weekly availability slots
router.post('/schedule/:id', authenticateToken, updateDoctorSchedule);

// Permanently remove physician from the clinical gateway
router.delete('/:id', authenticateToken, deleteDoctor);

export default router;