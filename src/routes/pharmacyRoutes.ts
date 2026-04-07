import express from 'express';
import { pharmacyController } from '../controllers/pharmacyController'; 
import { authenticateToken as verifyToken } from '../middleware/authMiddleware';

const router = express.Router();

/**
 * 💊 MEDICINE MANAGEMENT
 * Access restricted to authenticated clinical staff
 */
// Registration & List
router.post('/medicines', verifyToken, pharmacyController.addMedicine);
router.get('/medicines', verifyToken, pharmacyController.getAllMedicines);

// 🚀 NEW: Individual Item Operations (Required for Edit & View)
router.get('/medicines/:id', verifyToken, pharmacyController.getMedicineById);
router.put('/medicines/:id', verifyToken, pharmacyController.updateMedicine);
router.delete('/medicines/:id', verifyToken, pharmacyController.deleteMedicine);

/**
 * 🛒 INVENTORY & BILLING
 * Secure endpoints for transaction processing
 */
router.post('/sales', verifyToken, pharmacyController.createSale);
router.get('/alerts', verifyToken, pharmacyController.getInventoryAlerts);

export default router;