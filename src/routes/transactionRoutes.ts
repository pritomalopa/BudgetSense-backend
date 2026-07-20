import { Router } from 'express';
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  previewClassification,
  bulkClassify,
} from '../controllers/transactionController';
import { protect } from '../middleware/auth';

const router = Router();
router.use(protect);

router.get('/', getTransactions);
router.post('/', createTransaction);
router.post('/classify-preview', previewClassification);
router.post('/bulk-classify', bulkClassify);
router.patch('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
