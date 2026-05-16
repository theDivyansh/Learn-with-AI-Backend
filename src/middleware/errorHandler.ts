import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/apiError";
import { z } from "zod";

/**
 * Global Error Handler Middleware
 * Catches all errors from routes and converts them to JSON responses
 * Should be the last middleware registered
 */
export const globalErrorHandler = (
  error: any,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  // Set default error properties
  let statusCode = 500;
  let message = "Internal Server Error";

  // Log error for debugging
  console.error("Error:", {
    message: error.message,
    statusCode,
    timestamp: new Date().toISOString(),
    url: req.originalUrl,
    method: req.method,
  });

  // ============= ERROR TYPE HANDLING =============

  // ApiError (custom application errors)
  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
  }

  // Zod Validation Errors
  else if (error instanceof z.ZodError) {
    statusCode = 422;
    message = "Validation failed";

    res.status(statusCode).json({
      statusCode,
      message,
      errors: error.errors.map((err) => ({
        field: err.path.join("."),
        message: err.message,
        code: err.code,
      })),
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // JWT Errors (from jsonwebtoken library)
  else if (error.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token";
  } else if (error.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token has expired";
  }

  // Mongoose Validation Errors
  else if (error.name === "ValidationError") {
    statusCode = 422;
    message = "Validation failed";

    res.status(statusCode).json({
      statusCode,
      message,
      errors: Object.values(error.errors).map((err: any) => ({
        field: err.path,
        message: err.message,
      })),
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Mongoose Cast Errors (invalid ID format)
  else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
  }

  // Mongoose Duplicate Key Errors
  else if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern)[0];
    message = `${field} already exists`;
  }

  // Native Error
  else if (error instanceof Error) {
    message = error.message;
  }

  // ============= RESPONSE =============

  res.status(statusCode).json({
    statusCode,
    message,
    timestamp: new Date().toISOString(),
    // Include stack trace only in development
    ...(process.env.NODE_ENV === "development" && {
      stack: error.stack,
    }),
  });
};

/**
 * 404 Not Found Handler
 * Should be registered after all other routes
 */
export const notFoundHandler = (
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  res.status(404).json({
    statusCode: 404,
    message: `Route ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Validation Middleware Error Handler
 * Handles express-validator errors
 */
export const validationErrorHandler = (
  error: any,
  _req: Request,
  res: Response,
): void => {
  if (error.array && typeof error.array === "function") {
    const errors = error.array();
    res.status(422).json({
      statusCode: 422,
      message: "Validation failed",
      errors: errors.map((err: any) => ({
        field: err.param,
        message: err.msg,
      })),
      timestamp: new Date().toISOString(),
    });
  }
};
