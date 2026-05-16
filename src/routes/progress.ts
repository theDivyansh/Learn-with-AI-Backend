import { Router } from "express";
import LearningProgressController from "../controllers/LearningProgressController";
import { authenticateUser } from "../middleware/auth";

const router = Router();

// Apply authentication middleware to all progress routes
router.use(authenticateUser);

/**
 * GET /api/progress/:userId - Get complete learning dashboard
 */
router.get("/dashboard/:userId", LearningProgressController.getDashboard);

/**
 * GET /api/progress/:userId/all - Get all learning progress
 */
router.get("/:userId/all", LearningProgressController.getUserProgress);

/**
 * GET /api/progress - Get progress for specific topic
 * Query: { userId, topic }
 */
router.get("/", LearningProgressController.getProgress);

/**
 * GET /api/progress/:userId/sessions - Get recent sessions
 * Query: { limit? }
 */
router.get("/:userId/sessions", LearningProgressController.getRecentSessions);

export default router;
