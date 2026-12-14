import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { uploadCsv } from '../middleware/uploadMiddleware.js';
import {
  deleteResearchById,
  exportBatchCombinedCsv,
  getBatchById,
  getBatches,
  getResearchById,
  getResearchHistory,
  rerunResearchById,
  retryBatchCompany,
  startBatchResearch,
  startSingleResearch,
} from '../controllers/researchController.js';

const router = Router();

router.use(protect);

router.post('/single', startSingleResearch);
router.post('/batch', uploadCsv.single('file'), startBatchResearch);
router.get('/batches', getBatches);
router.get('/batch/:batchId', getBatchById);
router.post('/batch/:batchId/retry/:itemId', retryBatchCompany);
router.get('/batch/:batchId/export/csv', exportBatchCombinedCsv);
router.get('/history', getResearchHistory);

router.get('/:id', getResearchById);
router.delete('/:id', deleteResearchById);
router.post('/:id/rerun', rerunResearchById);

export default router;
