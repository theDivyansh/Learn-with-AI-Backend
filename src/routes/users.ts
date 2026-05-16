import { Router } from "express";
import UserController from "../controllers/UserController";
import { authenticateUser } from "../middleware/auth";

const router = Router();

/**
 * POST /api/users - Create new user
 */
router.post("/", UserController.createOrUpdateUser);

// Apply authentication middleware to protected user routes
router.use(authenticateUser);

/**
 * GET /api/users/:userId - Get user profile
 */
router.get("/:userId", UserController.getUser);

/**
 * PATCH /api/users/:userId/preferences - Update learning preferences
 */
router.patch("/:userId/preferences", UserController.updatePreferences);

export default router;
