import { Request, Response, NextFunction } from 'express';
import Review from '../models/Review';
import Template from '../models/Template';
import { catchAsync } from '../utils/catchAsync';
import { AppError } from '../utils/AppError';

const recalcTemplateRating = async (templateId: string) => {
  const stats = await Review.aggregate([
    { $match: { template: new (require('mongoose').Types.ObjectId)(templateId) } },
    { $group: { _id: '$template', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  await Template.findByIdAndUpdate(templateId, {
    avgRating: stats[0]?.avgRating || 0,
    reviewCount: stats[0]?.count || 0,
  });
};

export const getReviewsForTemplate = catchAsync(async (req: Request, res: Response) => {
  const reviews = await Review.find({ template: req.params.templateId })
    .populate('user', 'name photoURL')
    .sort({ createdAt: -1 });
  res.status(200).json({ status: 'success', reviews });
});

export const addReview = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const { rating, comment } = req.body;
  const templateId = req.params.templateId;

  const template = await Template.findById(templateId);
  if (!template) return next(new AppError('Template not found', 404));

  const review = await Review.findOneAndUpdate(
    { template: templateId, user: req.user!._id },
    { rating, comment },
    { new: true, upsert: true, runValidators: true }
  );

  await recalcTemplateRating(templateId);

  res.status(201).json({ status: 'success', review });
});

export const deleteReview = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!review) return next(new AppError('Review not found', 404));
  await recalcTemplateRating(String(review.template));
  res.status(204).json({ status: 'success', data: null });
});
