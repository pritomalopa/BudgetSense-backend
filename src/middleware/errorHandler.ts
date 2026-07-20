import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';

export const errorHandler = (
  err: AppError | Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const status = err instanceof AppError ? err.status : 'error';

  if (!(err instanceof AppError)) {
    console.error('UNEXPECTED ERROR:', err);
  }

  res.status(statusCode).json({
    status,
    message: err.message || 'Something went wrong on the server.',
  });
};

export const notFound = (req: Request, res: Response): void => {
  res.status(404).json({ status: 'fail', message: `Route not found: ${req.originalUrl}` });
};
