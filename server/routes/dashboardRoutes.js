import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  getDashboardStats,
  getRecentDashboardActivity,
  getSystemIntegrationsStatus,
} from '../controllers/dashboardController.js';

const router = Router();

router.use(protect);

router.get('/stats', getDashboardStats);
router.get('/recent', getRecentDashboardActivity);
router.get('/integrations', getSystemIntegrationsStatus);

export default router;
