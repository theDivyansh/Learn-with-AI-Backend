import express, { Router } from "express";
import authController from "../controllers/authController";
import { authenticateUser, rateLimitLogin } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

const authRouter: Router = express.Router();

/**
 * ============= PUBLIC ROUTES =============
 * No authentication required
 */

/**
 * POST /api/auth/signup
 * Register a new user account
 *
 * Request Body:
 * {
 *   "name": "John Doe",
 *   "email": "john@example.com",
 *   "password": "SecurePass123!",
 *   "confirmPassword": "SecurePass123!",
 *   "proficiencyLevel": "beginner",
 *   "learningStyle": "visual",
 *   "timezone": "UTC",
 *   "interests": ["JavaScript", "Web Development"]
 * }
 *
 * Response (201):
 * {
 *   "statusCode": 201,
 *   "message": "User registered successfully",
 *   "data": {
 *     "user": { ... },
 *     "accessToken": "eyJhbGc...",
 *     "refreshToken": "eyJhbGc..."
 *   }
 * }
 */
authRouter.post("/signup", asyncHandler(authController.signup));

/**
 * POST /api/auth/login
 * Authenticate user and get tokens
 *
 * Request Body:
 * {
 *   "email": "john@example.com",
 *   "password": "SecurePass123!",
 *   "rememberMe": true
 * }
 *
 * Response (200):
 * {
 *   "statusCode": 200,
 *   "message": "Login successful",
 *   "data": {
 *     "user": { ... },
 *     "accessToken": "eyJhbGc...",
 *     "refreshToken": "eyJhbGc..."
 *   }
 * }
 */
authRouter.post(
  "/login",
  rateLimitLogin, // Rate limit to prevent brute force
  asyncHandler(authController.login),
);

/**
 * ============= PROTECTED ROUTES =============
 * Require valid JWT token in Authorization header
 */

/**
 * GET /api/auth/me
 * Get current authenticated user
 *
 * Headers:
 * Authorization: Bearer <token>
 *
 * Response (200):
 * {
 *   "statusCode": 200,
 *   "message": "User fetched successfully",
 *   "data": {
 *     "user": { ... }
 *   }
 * }
 */
authRouter.get(
  "/me",
  authenticateUser,
  asyncHandler(authController.getCurrentUser),
);

/**
 * POST /api/auth/logout
 * Clear authentication tokens
 *
 * Headers:
 * Authorization: Bearer <token>
 *
 * Response (200):
 * {
 *   "statusCode": 200,
 *   "message": "Logged out successfully"
 * }
 */
authRouter.post("/logout", authenticateUser, authController.logout);

/**
 * POST /api/auth/change-password
 * Change user password
 *
 * Headers:
 * Authorization: Bearer <token>
 *
 * Request Body:
 * {
 *   "currentPassword": "OldPass123!",
 *   "newPassword": "NewSecurePass456!",
 *   "confirmPassword": "NewSecurePass456!"
 * }
 *
 * Response (200):
 * {
 *   "statusCode": 200,
 *   "message": "Password changed successfully"
 * }
 */
authRouter.post(
  "/change-password",
  authenticateUser,
  asyncHandler(authController.changePassword),
);

export default authRouter;
