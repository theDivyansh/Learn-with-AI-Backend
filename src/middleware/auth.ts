import { Request, Response, NextFunction } from "express";
import { verifyAccessToken, TokenPayload } from "../utils/jwt";
import { ApiError, HttpErrors } from "../utils/apiError";
import { User } from "../models/User";

/**
 * Augment Express Request to include user information
 * This allows TypeScript to recognize req.user
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: "user" | "admin" | "teacher";
      };
      token?: string;
    }
  }
}

/**
 * Authentication Middleware
 * Verifies JWT token and attaches user info to request
 * Protected routes require this middleware
 *
 * Usage:
 * router.get("/profile", authenticateUser, getProfile);
 */
export const authenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void | Response> => {
  try {
    // Extract token from Bearer scheme
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw HttpErrors.unauthorized("No token provided");
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix
    req.token = token;

    // Verify token
    let decoded: TokenPayload;
    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      throw HttpErrors.unauthorized(
        error instanceof Error ? error.message : "Invalid token",
      );
    }

    // Attach user info to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

    // Verify user still exists in database
    const user = await User.findById(decoded.userId).select("_id isActive");

    if (!user) {
      throw HttpErrors.unauthorized("User not found");
    }

    if (!user.isActive) {
      throw HttpErrors.forbidden("User account is inactive");
    }

    next();
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({
        statusCode: error.statusCode,
        message: error.message,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(500).json({
      statusCode: 500,
      message: "Authentication failed",
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * Optional Authentication Middleware
 * Verifies token if provided, but doesn't fail if missing
 * Useful for endpoints that work for both authenticated and unauthenticated users
 */
export const optionalAuthenticateUser = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void | ReturnType<NextFunction>> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(); // Continue without authentication
    }

    const token = authHeader.slice(7);
    req.token = token;

    try {
      const decoded = verifyAccessToken(token);

      // Verify user exists
      const user = await User.findById(decoded.userId).select("_id isActive");

      if (user && user.isActive) {
        req.user = {
          userId: decoded.userId,
          email: decoded.email,
          role: decoded.role,
        };
      }
    } catch (error) {
      // Silently ignore token errors for optional auth
      console.log("Optional auth token verification failed");
    }

    next();
  } catch (error) {
    console.error("Optional auth error:", error);
    next();
  }
};

/**
 * Authorization Middleware
 * Restricts access to specific roles
 *
 * Usage:
 * router.delete("/users/:id", authenticateUser, authorizeRoles("admin"), deleteUser);
 */
export const authorizeRoles = (
  ...allowedRoles: Array<"user" | "admin" | "teacher">
) => {
  return (req: Request, res: Response, next: NextFunction): void | Response => {
    if (!req.user) {
      return res.status(401).json({
        statusCode: 401,
        message: "Unauthorized",
        timestamp: new Date().toISOString(),
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        statusCode: 403,
        message: `Access denied. Required roles: ${allowedRoles.join(", ")}`,
        timestamp: new Date().toISOString(),
      });
    }

    return next();
  };
};

/**
 * Admin-only Middleware
 * Shorthand for authorizeRoles("admin")
 */
export const adminOnly = authorizeRoles("admin");

/**
 * Teacher or Admin Middleware
 * Shorthand for authorizeRoles("teacher", "admin")
 */
export const teacherOrAdmin = authorizeRoles("teacher", "admin");

/**
 * Rate Limiting Middleware
 * Prevents brute force attacks on auth endpoints
 * Simple in-memory implementation; use redis-rate-limit for production
 */
const loginAttempts = new Map<string, { count: number; resetTime: number }>();

export const rateLimitLogin = (
  req: Request,
  res: Response,
  next: NextFunction,
): void | Response => {
  const email = req.body.email || req.ip;
  const maxAttempts = 5;
  const windowMs = 15 * 60 * 1000; // 15 minutes

  const now = Date.now();
  const record = loginAttempts.get(email);

  if (record && now < record.resetTime) {
    if (record.count >= maxAttempts) {
      return res.status(429).json({
        statusCode: 429,
        message: "Too many login attempts. Please try again later.",
        timestamp: new Date().toISOString(),
      });
    }
    record.count++;
  } else {
    loginAttempts.set(email, { count: 1, resetTime: now + windowMs });
  }

  return next();
};
