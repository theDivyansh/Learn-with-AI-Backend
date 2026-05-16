import { Request, Response, NextFunction } from "express";

/**
 * Async Handler Wrapper
 * Wraps async route handlers to catch errors and pass them to error middleware
 * Eliminates the need for try-catch blocks in controllers
 *
 * Usage:
 * router.post("/login", asyncHandler(authController.login));
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>,
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Async Handler with specific error handling
 * For more complex scenarios
 */
export const asyncHandlerWithErrorHandling = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>,
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      console.error("Async handler error:", error);
      next(error);
    }
  };
};
