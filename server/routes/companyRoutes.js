import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getCompanyCompetitors, getCompanyProfile } from '../controllers/companyController.js';

const router = Router();

router.use(protect);

router.get('/:id', getCompanyProfile);
router.get('/:id/competitors', getCompanyCompetitors);

export default router;
