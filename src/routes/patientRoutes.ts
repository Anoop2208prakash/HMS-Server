import express from 'express';
import { 
  getAllPatients, 
  getPatientById, 
  updatePatient, 
  deletePatient 
} from '../controllers/patientController.js'; 
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * 👤 PATIENT MANAGEMENT GATEWAY
 * Base Route: /api/patients
 */

// Handle bulk operations and directory fetching
router.route('/')
  .get(authenticateToken, getAllPatients); // GET /api/patients

// Handle operations for specific clinical records
router.route('/:id')
  .get(authenticateToken, getPatientById)  // GET /api/patients/:id (Edit/Profile)
  .put(authenticateToken, updatePatient)   // PUT /api/patients/:id (Sync/Update)
  .delete(authenticateToken, deletePatient); // DELETE /api/patients/:id (Purge)

export default router;