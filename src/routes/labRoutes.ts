import { Router } from 'express';
import { labController } from '../controllers/labController.js';

const router = Router();

/**
 * 🧪 DIAGNOSTIC TEST CATALOG
 * Manage the available tests (e.g., Blood Sugar, X-Ray, etc.)
 */
router.route('/tests')
  .post(labController.createLabTest)      // POST /api/lab/tests
  .get(labController.getAllLabTests);     // GET /api/lab/tests

router.route('/tests/:id')
  .get(labController.getLabTestById)      // GET /api/lab/tests/:id
  .put(labController.updateLabTest)       // PUT /api/lab/tests/:id
  .delete(labController.deleteLabRecord); // DELETE /api/lab/tests/:id?type=test

/**
 * 📄 PATIENT LAB REPORTS
 * Manage actual clinical orders and test results
 */
router.route('/reports')
  .post(labController.createLabReport)    // POST /api/lab/reports
  .get(labController.getAllReports);      // GET /api/lab/reports

router.route('/reports/:id')
  .get(labController.getReportById)        // GET /api/lab/reports/:id
  .put(labController.updateReportResults)  // PUT /api/lab/reports/:id
  .delete(labController.deleteLabRecord);  // DELETE /api/lab/reports/:id?type=report

// Fetch full diagnostic history for a specific patient
router.get('/reports/patient/:patientId', labController.getReportsByPatient);

/**
 * 📊 ANALYTICS & INSIGHTS
 * Dedicated endpoints for the Analytics dashboard modules
 */
router.get('/analytics/patients', labController.getPatientAnalytics);       // GET /api/lab/analytics/patients
router.get('/analytics/revenue', labController.getRevenueAnalytics);         // GET /api/lab/analytics/revenue
router.get('/analytics/appointments', labController.getAppointmentMetrics);  // GET /api/lab/analytics/appointments

export default router;