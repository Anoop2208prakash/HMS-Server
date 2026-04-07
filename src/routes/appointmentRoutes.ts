import express from 'express';
import { 
  bookAppointment, 
  getAllAppointments, 
  getAppointmentById, 
  updateAppointment, 
  deleteAppointment,
  getDoctorMeAppointments, // 🚀 Added
  getPatientMeAppointments  // 🚀 Added
} from '../controllers/appointmentController.js'; 
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * 📅 Appointment Management Gateway
 * Base Route: /api/appointments
 */

// --- 🩺 Role-Specific Clinical Queues ---

// 🚀 DOCTOR'S QUEUE: Fetch only appointments assigned to the logged-in physician
router.get('/doctor-me', authenticateToken, getDoctorMeAppointments);

// 🚀 PATIENT'S PORTAL: Fetch personal visit history for the logged-in patient
router.get('/my-visits', authenticateToken, getPatientMeAppointments);


// --- 📋 General Management ---

// 📋 Global Directory: Fetch all scheduled clinical visits (Admin/Staff View)
router.get('/', authenticateToken, getAllAppointments);

// 🔍 Visit Resolver: Fetch details for a specific appointment
// (Placed below specialized routes to prevent ID collision)
router.get('/:id', authenticateToken, getAppointmentById);

// 📝 Clinical Scheduler: Book a new appointment slot
router.post('/', authenticateToken, bookAppointment);

// 🔄 Sync & Reschedule: Update status (Confirmed/Cancelled) or Date
router.put('/:id', authenticateToken, updateAppointment);

// 🗑️ Record Purge: Permanently remove an appointment from the system
router.delete('/:id', authenticateToken, deleteAppointment);

export default router;