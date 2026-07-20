import { Router } from 'express';
import { getReviewsForTemplate, addReview, deleteReview } from '../controllers/reviewController';
import { protect } from '../middleware/auth';

const router = Router({ mergeParams: true });

router.get('/', getReviewsForTemplate);
router.post('/', protect, addReview);
router.delete('/:id', protect, deleteReview);

export default router;
