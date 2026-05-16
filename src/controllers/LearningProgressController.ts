import { Request, Response } from "express";
import { User } from "../models/User";
import { LearningProgress } from "../models/LearningProgress";
import { Session } from "../models/Session";

export class LearningProgressController {
  constructor() {
    this.getProgress = this.getProgress.bind(this);
    this.getUserProgress = this.getUserProgress.bind(this);
    this.getRecentSessions = this.getRecentSessions.bind(this);
    this.getDashboard = this.getDashboard.bind(this);
  }

  /**
   * Get user learning progress for a topic
   */
  async getProgress(req: Request, res: Response): Promise<void> {
    try {
      const { userId, topic } = req.query;

      const progress = await LearningProgress.findOne({
        userId,
        topic,
      });

      if (!progress) {
        res.status(404).json({ error: "No progress found" });
        return;
      }

      res.json(progress);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  /**
   * Get all learning progress for a user
   */
  async getUserProgress(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;

      const progress = await LearningProgress.find({ userId }).sort({
        topic: 1,
      });

      const dashboard = {
        totalAccuracy: LearningProgressController.calculateAverage(
          progress.map((p) => p.accuracy),
        ),
        totalTopics: progress.length,
        completedTopics: progress.filter((p) => p.accuracy >= 80).length,
        avgTimePerSession: LearningProgressController.calculateAverage(
          progress.map((p) => p.averageTime),
        ),
        totalTimeSpent: progress.reduce((sum, p) => sum + p.timeSpent, 0),
        topics: progress,
      };

      res.json(dashboard);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  /**
   * Get recent sessions
   */
  async getRecentSessions(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const limit = parseInt(req.query.limit as string) || 10;

      const sessions = await Session.find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit);

      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  /**
   * Get dashboard metrics
   */
  async getDashboard(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      console.log("🔍 Fetching dashboard for userId:", userId);

      const user = await User.findById(userId);
      console.log("👤 User found:", user?.name, "ID:", user?._id);

      const progress = await LearningProgress.find({ userId });
      console.log("📊 Progress records found:", progress.length);

      const sessions = await Session.find({ userId });
      console.log("📝 Sessions found:", sessions.length);

      const thisWeekSessions = sessions.filter(
        (s) =>
          new Date(s.createdAt).getTime() >
          Date.now() - 7 * 24 * 60 * 60 * 1000,
      );

      const dashboard = {
        user: {
          name: user?.name,
          level: user?.proficiencyLevel,
          learningStyle: user?.learningStyle,
        },
        stats: {
          totalAccuracy: LearningProgressController.calculateAverage(
            progress.map((p) => p.accuracy),
          ),
          totalTopics: progress.length,
          masteredTopics: progress.filter((p) => p.accuracy >= 85).length,
          inProgressTopics: progress.filter(
            (p) => p.accuracy >= 50 && p.accuracy < 85,
          ).length,
          needsWorkTopics: progress.filter((p) => p.accuracy < 50).length,
          thisWeekSessions: thisWeekSessions.length,
          avgAccuracyThisWeek: LearningProgressController.calculateAverage(
            thisWeekSessions.map((s) => s.accuracy),
          ),
          totalLearningHours:
            progress.reduce((sum, p) => sum + p.timeSpent, 0) / 60,
        },
        recentActivity: thisWeekSessions.slice(0, 5).map((s) => ({
          topic: s.topic,
          accuracy: s.accuracy,
          date: s.createdAt,
        })),
      };

      res.json(dashboard);
    } catch (error) {
      console.error("❌ Dashboard error:", error);
      res.status(500).json({ error: (error as Error).message });
    }
  }

  private static calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return (
      Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) /
      100
    );
  }
}

export default new LearningProgressController();
