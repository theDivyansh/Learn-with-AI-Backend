import { Router } from "express";
import ContentController from "../controllers/ContentController";
import { authenticateUser } from "../middleware/auth";

const router = Router();

// Apply authentication middleware to all content routes
router.use(authenticateUser);

/**
 * POST /api/content/generate - Generate adaptive content
 * Body: { userId, topic, subtopic, contentType: 'explanation' | 'quiz', difficulty?, questionCount? }
 */
router.post("/generate", ContentController.generateContent);

/**
 * POST /api/content/submit-answers - Submit and evaluate quiz answers
 * Body: { userId, topic, subtopic, difficulty, answers, startTime }
 */
router.post("/submit-answers", ContentController.submitAnswers);

/**
 * GET /api/content/adaptive-next - Get adaptive next content recommendation
 * Query: { userId, topic }
 */
router.get("/adaptive-next", ContentController.getAdaptiveNext);

export default router;
