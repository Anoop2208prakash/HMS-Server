import { Router } from 'express';
import { searchController } from '../controllers/searchController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

/**
 * 🔍 GLOBAL CLINICAL SEARCH
 * Path: /api/search
 * * This endpoint allows authorized staff to search across 
 * Users, Patients, and Doctors from a single entry point.
 */
router.get('/', authenticateToken, searchController.globalSearch);

export default router;