import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { exportCsv, exportJson, exportPdf } from '../controllers/exportController.js';

const router = Router();

router.use(protect);

router.get('/:id/pdf', exportPdf);
router.get('/:id/csv', exportCsv);
router.get('/:id/json', exportJson);

export default router;
