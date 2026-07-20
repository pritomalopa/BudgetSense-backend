import { Router } from 'express';
import { getMonthlyInsights, chatMessage } from '../controllers/aiController';
import { protect } from '../middleware/auth';

const router = Router();
router.use(protect);

router.get('/insights', getMonthlyInsights);
router.post('/chat', chatMessage);

export default router;
