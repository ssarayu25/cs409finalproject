import { Router } from 'express';
import {
  getRequirements,
  calculateAudit
} from '../controllers/degree.js';

const router = Router();

router.get('/requirements', getRequirements);
router.post('/audit', calculateAudit);

export default router;