import { Router } from 'express';
import { firebaseLogin, demoLogin, getMe, updateMe } from '../controllers/authController';
import { protect } from '../middleware/auth';

const router = Router();

router.post('/firebase-login', firebaseLogin);
router.post('/demo-login', demoLogin);
router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);

export default router;
