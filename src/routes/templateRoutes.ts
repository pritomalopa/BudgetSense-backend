import { Router } from 'express';
import {
  getTemplates,
  getTemplateById,
  getRelatedTemplates,
  createTemplate,
  getMyTemplates,
  updateTemplate,
  deleteTemplate,
} from '../controllers/templateController';
import { protect } from '../middleware/auth';
import reviewRoutes from './reviewRoutes';

const router = Router();

// public
router.get('/', getTemplates);
router.get('/:id', getTemplateById);
router.get('/:id/related', getRelatedTemplates);
router.use('/:templateId/reviews', reviewRoutes);

// protected
router.get('/mine/list', protect, getMyTemplates);
router.post('/', protect, createTemplate);
router.patch('/:id', protect, updateTemplate);
router.delete('/:id', protect, deleteTemplate);

export default router;
