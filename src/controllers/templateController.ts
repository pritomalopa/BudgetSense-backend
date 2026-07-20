import { Request, Response, NextFunction } from 'express';
import Template from '../models/Template';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';

// Public: listing page with search + filter (category, incomeRange) + sort + pagination
export const getTemplates = catchAsync(async (req: Request, res: Response) => {
  const { search, category, incomeRange, sort = '-createdAt', page = '1', limit = '8' } = req.query;

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (incomeRange) filter.incomeRange = incomeRange;
  if (search) filter.$text = { $search: String(search) };

  const pageNum = Math.max(1, parseInt(page as string, 10));
  const limitNum = Math.max(1, parseInt(limit as string, 10));

  const [templates, total] = await Promise.all([
    Template.find(filter)
      .sort(sort as string)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Template.countDocuments(filter),
  ]);

  res.status(200).json({
    status: 'success',
    results: templates.length,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    templates,
  });
});

export const getTemplateById = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const template = await Template.findById(req.params.id).populate('createdBy', 'name photoURL');
  if (!template) return next(new AppError('Template not found', 404));
  res.status(200).json({ status: 'success', template });
});

export const getRelatedTemplates = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const template = await Template.findById(req.params.id);
  if (!template) return next(new AppError('Template not found', 404));

  const related = await Template.find({
    _id: { $ne: template._id },
    category: template.category,
  }).limit(3);

  res.status(200).json({ status: 'success', related });
});

// Protected: /items/add equivalent
export const createTemplate = catchAsync(async (req: Request, res: Response) => {
  const { title, shortDescription, fullDescription, category, incomeRange, difficulty, image, allocation } = req.body;

  const template = await Template.create({
    title,
    shortDescription,
    fullDescription,
    category,
    incomeRange,
    difficulty,
    image: image || 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800',
    allocation,
    createdBy: req.user!._id,
  });

  res.status(201).json({ status: 'success', template });
});

// Protected: /items/manage - list only the current user's templates
export const getMyTemplates = catchAsync(async (req: Request, res: Response) => {
  const templates = await Template.find({ createdBy: req.user!._id }).sort({ createdAt: -1 });
  res.status(200).json({ status: 'success', templates });
});

export const updateTemplate = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const template = await Template.findOneAndUpdate(
    { _id: req.params.id, createdBy: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!template) return next(new AppError('Template not found or not owned by you', 404));
  res.status(200).json({ status: 'success', template });
});

export const deleteTemplate = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const template = await Template.findOneAndDelete({ _id: req.params.id, createdBy: req.user!._id });
  if (!template) return next(new AppError('Template not found or not owned by you', 404));
  res.status(204).json({ status: 'success', data: null });
});
