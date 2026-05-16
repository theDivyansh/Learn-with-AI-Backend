import { Request, Response } from "express";
import { User } from "../models/User";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt";
import { HttpErrors } from "../utils/apiError";
import {
  validateSignup,
  validateLogin,
  validateChangePassword,
  formatValidationError,
} from "../validators/authValidator";
import { z } from "zod";

/**
 * Auth Controller
 * Handles all authentication operations:
 * - User registration (signup)
 * - User login
 * - Token refresh
 * - Password change
 * - Get current user
 */

/**
 * SIGNUP Controller
 * Create new user account
 *
 * POST /api/auth/signup
 * Body: { name, email, password, confirmPassword, ... }
 * Response: { user, accessToken, refreshToken }
 */
export const signup = async (req: Request, res: Response) => {
  try {
    // ============= VALIDATION =============
    let validatedData;
    try {
      validatedData = validateSignup({ body: req.body });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse = formatValidationError(error);
        return res.status(errorResponse.statusCode).json(errorResponse);
      }
      throw error;
    }

    // ============= CHECK EXISTING USER =============
    const existingUser = await User.findOne({ email: validatedData.email });
    if (existingUser) {
      throw HttpErrors.conflict(
        "Email already registered. Please use a different email or login.",
      );
    }

    // ============= CREATE NEW USER =============
    const user = new User({
      name: validatedData.name,
      email: validatedData.email,
      password: validatedData.password,
      proficiencyLevel: validatedData.proficiencyLevel,
      learningStyle: validatedData.learningStyle,
      timezone: validatedData.timezone,
      interests: validatedData.interests,
      isEmailVerified: false, // In production, send verification email
      isActive: true,
    });

    // Save triggers pre-save password hashing
    await user.save();

    // ============= GENERATE TOKENS =============
    const accessToken = generateAccessToken(
      user._id.toString(),
      user.email,
      user.role,
    );
    const refreshToken = generateRefreshToken(user._id.toString());

    // ============= RESPONSE =============
    return res.status(201).json({
      statusCode: 201,
      message: "User registered successfully",
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          proficiencyLevel: user.proficiencyLevel,
          learningStyle: user.learningStyle,
          createdAt: user.createdAt,
        },
        accessToken,
        refreshToken,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof HttpErrors.constructor || (error as any).statusCode) {
      const apiError = error as any;
      return res.status(apiError.statusCode).json({
        statusCode: apiError.statusCode,
        message: apiError.message,
        timestamp: new Date().toISOString(),
      });
    }

    throw error;
  }
};

/**
 * LOGIN Controller
 * Authenticate user with email and password
 *
 * POST /api/auth/login
 * Body: { email, password, rememberMe? }
 * Response: { user, accessToken, refreshToken }
 */
export const login = async (req: Request, res: Response) => {
  try {
    // ============= VALIDATION =============
    let validatedData;
    try {
      validatedData = validateLogin({ body: req.body });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse = formatValidationError(error);
        return res.status(errorResponse.statusCode).json(errorResponse);
      }
      throw error;
    }

    // ============= FIND USER =============
    const user = await User.findOne({ email: validatedData.email }).select(
      "+password",
    );

    if (!user || !user.isActive) {
      throw HttpErrors.unauthorized("Invalid email or password");
    }

    // ============= VERIFY PASSWORD =============
    const isPasswordValid = await user.comparePassword(validatedData.password);

    if (!isPasswordValid) {
      throw HttpErrors.unauthorized("Invalid email or password");
    }

    // ============= UPDATE LAST LOGIN =============
    user.lastLogin = new Date();
    await user.save();

    // ============= GENERATE TOKENS =============
    const accessToken = generateAccessToken(
      user._id.toString(),
      user.email,
      user.role,
    );
    const refreshToken = generateRefreshToken(user._id.toString());

    // ============= SET COOKIES (optional) =============
    if (validatedData.rememberMe) {
      const cookieExpires = parseInt(process.env.COOKIE_EXPIRES || "7", 10);
      res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: cookieExpires * 24 * 60 * 60 * 1000,
      });

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
    }

    // ============= RESPONSE =============
    return res.status(200).json({
      statusCode: 200,
      message: "Login successful",
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          proficiencyLevel: user.proficiencyLevel,
          learningStyle: user.learningStyle,
          lastLogin: user.lastLogin,
        },
        accessToken,
        refreshToken,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if ((error as any).statusCode) {
      const apiError = error as any;
      return res.status(apiError.statusCode).json({
        statusCode: apiError.statusCode,
        message: apiError.message,
        timestamp: new Date().toISOString(),
      });
    }

    throw error;
  }
};

/**
 * LOGOUT Controller
 * Clear tokens from client
 * Note: Real logout is handled on frontend by removing tokens
 *
 * POST /api/auth/logout
 */
export const logout = (_req: Request, res: Response): Response => {
  // Clear cookies if they exist
  res.clearCookie("accessToken");
  res.clearCookie("refreshToken");

  return res.status(200).json({
    statusCode: 200,
    message: "Logged out successfully",
    timestamp: new Date().toISOString(),
  });
};

/**
 * GET CURRENT USER Controller
 * Retrieve authenticated user information
 *
 * GET /api/auth/me
 * Headers: Authorization: Bearer <token>
 * Response: { user }
 */
export const getCurrentUser = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw HttpErrors.unauthorized("User not authenticated");
    }

    // Fetch full user details from database
    const user = await User.findById(req.user.userId);

    if (!user) {
      throw HttpErrors.notFound("User not found");
    }

    return res.status(200).json({
      statusCode: 200,
      message: "User fetched successfully",
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          proficiencyLevel: user.proficiencyLevel,
          learningStyle: user.learningStyle,
          interests: user.interests,
          timezone: user.timezone,
          isEmailVerified: user.isEmailVerified,
          isActive: user.isActive,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if ((error as any).statusCode) {
      const apiError = error as any;
      return res.status(apiError.statusCode).json({
        statusCode: apiError.statusCode,
        message: apiError.message,
        timestamp: new Date().toISOString(),
      });
    }

    throw error;
  }
};

/**
 * CHANGE PASSWORD Controller
 * Change user's password
 *
 * POST /api/auth/change-password
 * Body: { currentPassword, newPassword, confirmPassword }
 */
export const changePassword = async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      throw HttpErrors.unauthorized("User not authenticated");
    }

    // ============= VALIDATION =============
    let validatedData;
    try {
      validatedData = validateChangePassword({ body: req.body });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorResponse = formatValidationError(error);
        return res.status(errorResponse.statusCode).json(errorResponse);
      }
      throw error;
    }

    // ============= FETCH USER WITH PASSWORD =============
    const user = await User.findById(req.user.userId).select("+password");

    if (!user) {
      throw HttpErrors.notFound("User not found");
    }

    // ============= VERIFY CURRENT PASSWORD =============
    const isCurrentPasswordValid = await user.comparePassword(
      validatedData.currentPassword,
    );

    if (!isCurrentPasswordValid) {
      throw HttpErrors.unauthorized("Current password is incorrect");
    }

    // ============= UPDATE PASSWORD =============
    user.password = validatedData.newPassword;
    await user.save();

    return res.status(200).json({
      statusCode: 200,
      message: "Password changed successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    if ((error as any).statusCode) {
      const apiError = error as any;
      return res.status(apiError.statusCode).json({
        statusCode: apiError.statusCode,
        message: apiError.message,
        timestamp: new Date().toISOString(),
      });
    }

    throw error;
  }
};

export default {
  signup,
  login,
  logout,
  getCurrentUser,
  changePassword,
};
