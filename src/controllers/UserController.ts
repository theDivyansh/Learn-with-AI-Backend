import { Request, Response } from "express";
import { User } from "../models/User";
import { validateUpdateProfile } from "../validators/authValidator";
import { z } from "zod";

export class UserController {
  /**
   * Create or update user profile (legacy endpoint)
   * Kept for backward compatibility
   * For guest signup: generates a random password if not provided
   */
  async createOrUpdateUser(req: Request, res: Response): Promise<void> {
    try {
      const {
        email,
        name,
        proficiencyLevel,
        learningStyle,
        interests,
        timezone,
      } = req.body;

      let user = await User.findOne({ email });

      if (user) {
        user.name = name || user.name;
        user.proficiencyLevel = proficiencyLevel || user.proficiencyLevel;
        user.learningStyle = learningStyle || user.learningStyle;
        user.interests = interests || user.interests;
        user.timezone = timezone || user.timezone;
        await user.save();
      } else {
        // Generate a random password for guest signup
        const randomPassword = Math.random().toString(36).slice(-12) + "aB1!";

        user = await User.create({
          email,
          name,
          password: randomPassword,
          proficiencyLevel: proficiencyLevel || "beginner",
          learningStyle: learningStyle || "visual",
          interests: interests || [],
          timezone: timezone || "UTC",
        });
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  /**
   * Get user profile
   * Returns full user details
   *
   * GET /api/users/:userId
   */
  async getUser(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      const user = await User.findById(userId);

      if (!user) {
        res.status(404).json({
          statusCode: 404,
          message: "User not found",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        statusCode: 200,
        message: "User fetched successfully",
        data: { user },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        statusCode: 500,
        message: (error as Error).message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Update user learning preferences
   * Requires authentication
   *
   * PATCH /api/users/profile
   */
  async updatePreferences(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          statusCode: 401,
          message: "User not authenticated",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Validate input
      let validatedData;
      try {
        validatedData = validateUpdateProfile({ body: req.body });
      } catch (error) {
        if (error instanceof z.ZodError) {
          res.status(422).json({
            statusCode: 422,
            message: "Validation failed",
            errors: error.errors.map((err) => ({
              field: err.path.join("."),
              message: err.message,
            })),
            timestamp: new Date().toISOString(),
          });
          return;
        }
        throw error;
      }

      // Find and update user
      const user = await User.findByIdAndUpdate(
        req.user.userId,
        { ...validatedData },
        { new: true, runValidators: true },
      );

      if (!user) {
        res.status(404).json({
          statusCode: 404,
          message: "User not found",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        statusCode: 200,
        message: "Profile updated successfully",
        data: { user },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        statusCode: 500,
        message: (error as Error).message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Update user profile (authenticated endpoint)
   * Requires authentication
   *
   * PATCH /api/users/me
   */
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          statusCode: 401,
          message: "User not authenticated",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Validate input
      let validatedData;
      try {
        validatedData = validateUpdateProfile({ body: req.body });
      } catch (error) {
        if (error instanceof z.ZodError) {
          res.status(422).json({
            statusCode: 422,
            message: "Validation failed",
            errors: error.errors.map((err) => ({
              field: err.path.join("."),
              message: err.message,
            })),
            timestamp: new Date().toISOString(),
          });
          return;
        }
        throw error;
      }

      // Find and update user
      const user = await User.findByIdAndUpdate(
        req.user.userId,
        { ...validatedData },
        { new: true, runValidators: true },
      );

      if (!user) {
        res.status(404).json({
          statusCode: 404,
          message: "User not found",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        statusCode: 200,
        message: "Profile updated successfully",
        data: { user },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        statusCode: 500,
        message: (error as Error).message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Deactivate user account
   * Requires authentication
   *
   * POST /api/users/deactivate
   */
  async deactivateAccount(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          statusCode: 401,
          message: "User not authenticated",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const user = await User.findByIdAndUpdate(
        req.user.userId,
        { isActive: false },
        { new: true },
      );

      if (!user) {
        res.status(404).json({
          statusCode: 404,
          message: "User not found",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        statusCode: 200,
        message: "Account deactivated successfully",
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        statusCode: 500,
        message: (error as Error).message,
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default new UserController();
