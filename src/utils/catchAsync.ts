import { Request, Response, NextFunction, RequestHandler } from 'express';

// Wraps async controller functions so rejected promises are forwarded to Express's error handler
export const catchAsync =
  (fn: RequestHandler) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
