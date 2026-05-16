import { LearningProgress } from "../models/LearningProgress";
import { Session } from "../models/Session";
import mongoose from "mongoose";

export interface AdaptiveSettings {
  difficulty: "easy" | "medium" | "hard";
  nextTopic?: string;
  shouldRevise: boolean;
  reviseTopic?: string;
  estimatedTimeToMastery: number; // hours
}

export class AdaptiveAlgorithmService {
  /**
   * Calculate difficulty progression based on accuracy
   * - If accuracy > 80%: Increase difficulty
   * - If accuracy 50-80%: Keep same difficulty
   * - If accuracy < 50%: Decrease difficulty
   */
  async calculateNextDifficulty(
    userId: mongoose.Types.ObjectId,
    topic: string,
    currentAccuracy: number,
  ): Promise<"easy" | "medium" | "hard"> {
    const progress = await LearningProgress.findOne({
      userId,
      topic,
    });

    let currentDifficulty = progress?.difficulty || "easy";

    if (currentAccuracy > 85) {
      // Progress to harder difficulty
      if (currentDifficulty === "easy") return "medium";
      if (currentDifficulty === "medium") return "hard";
      return "hard";
    } else if (currentAccuracy < 50) {
      // Go back to easier difficulty
      if (currentDifficulty === "hard") return "medium";
      if (currentDifficulty === "medium") return "easy";
      return "easy";
    }

    return currentDifficulty;
  }

  /**
   * Detect weak areas from recent performance
   */
  async detectWeakAreas(
    userId: mongoose.Types.ObjectId,
    topic: string,
  ): Promise<string[]> {
    const sessions = await Session.find({
      userId,
      topic,
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, // Last 7 days
    }).sort({ createdAt: -1 });

    const weakAreas: { [key: string]: number } = {};

    sessions.forEach((session) => {
      session.attempts.forEach((attempt) => {
        if (!attempt.isCorrect) {
          const topic = this.extractTopic(attempt.question);
          weakAreas[topic] = (weakAreas[topic] || 0) + 1;
        }
      });
    });

    // Sort by frequency and return top 3
    return Object.entries(weakAreas)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([area]) => area);
  }

  /**
   * Calculate learning streaks
   */
  async calculateStreak(
    userId: mongoose.Types.ObjectId,
    topic: string,
  ): Promise<number> {
    const sessions = await Session.find({ userId, topic })
      .sort({ createdAt: -1 })
      .limit(30);

    if (sessions.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < sessions.length; i++) {
      const sessionDate = new Date(sessions[i].createdAt);
      sessionDate.setHours(0, 0, 0, 0);

      const expectedDate = new Date(today);
      expectedDate.setDate(expectedDate.getDate() - i);

      if (sessionDate.getTime() === expectedDate.getTime()) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  }

  /**
   * Generate adaptive learning settings
   */
  async generateAdaptiveSettings(
    userId: mongoose.Types.ObjectId,
    topic: string,
    currentAccuracy: number,
  ): Promise<AdaptiveSettings> {
    const difficulty = await this.calculateNextDifficulty(
      userId,
      topic,
      currentAccuracy,
    );
    const weakAreas = await this.detectWeakAreas(userId, topic);
    const shouldRevise = currentAccuracy < 70 && weakAreas.length > 0;

    // Calculate time to mastery based on current progress
    const progress = await LearningProgress.findOne({ userId, topic });
    const estimatedTimeToMastery = this.calculateTimeToMastery(
      currentAccuracy,
      progress?.totalAttempts || 0,
    );

    return {
      difficulty,
      shouldRevise,
      reviseTopic: shouldRevise ? weakAreas[0] : undefined,
      estimatedTimeToMastery,
    };
  }

  /**
   * Calculate learning rate and time to mastery
   */
  private calculateTimeToMastery(
    currentAccuracy: number,
    attempts: number,
  ): number {
    // Using Ebbinghaus forgetting curve principles
    const targetAccuracy = 90;
    const currentDeficit = targetAccuracy - currentAccuracy;

    if (currentDeficit <= 0) {
      return 0.5; // Already near mastery
    }

    // Estimate: ~1-2 hours per 20% improvement
    const hoursPerPercent = 0.075;
    const estimatedHours = currentDeficit * hoursPerPercent;

    // Adjust based on number of attempts (learning curve effect)
    const learningCurveAdjustment = Math.log(Math.max(attempts, 1) + 1) * 0.2;

    return Math.max(0.5, estimatedHours - learningCurveAdjustment);
  }

  /**
   * Get recommended next topic based on profile
   */
  async getNextTopicRecommendation(
    userId: mongoose.Types.ObjectId,
    currentTopic: string,
  ): Promise<{ topic: string; reason: string }> {
    const progress = await LearningProgress.find({ userId }).sort({
      accuracy: 1,
    });

    // Find lowest performing topic that's not current
    const lowestPerforming = progress.find(
      (p) => p.topic !== currentTopic && p.accuracy < 75,
    );

    if (lowestPerforming) {
      return {
        topic: lowestPerforming.topic,
        reason: `Revision needed: Currently at ${lowestPerforming.accuracy}% accuracy`,
      };
    }

    // Find next unlearned topic
    return {
      topic: "Choose your next topic",
      reason: "You are doing great! Select a new topic to continue learning.",
    };
  }

  /**
   * Track performance metrics for ML-based recommendations
   */
  async updatePerformanceMetrics(
    userId: mongoose.Types.ObjectId,
    topic: string,
    accuracy: number,
    timeSpent: number,
  ): Promise<void> {
    let progress = await LearningProgress.findOne({ userId, topic });

    if (!progress) {
      progress = await LearningProgress.create({
        userId,
        topic,
        subtopic: topic,
        accuracy,
        correctAttempts: Math.round((accuracy / 100) * 5),
        totalAttempts: 5,
        averageTime: timeSpent,
        timeSpent,
        difficulty: "easy",
      });
    } else {
      progress.totalAttempts += 1;
      progress.correctAttempts += Math.round(accuracy / 100);
      progress.accuracy = (
        (progress.correctAttempts / progress.totalAttempts) *
        100
      ).toFixed(0) as any;
      progress.averageTime = (progress.averageTime + timeSpent) / 2;
      progress.timeSpent += timeSpent;
      progress.lastSessionDate = new Date();
      progress.streakDays = await this.calculateStreak(userId, topic);

      await progress.save();
    }
  }

  /**
   * Extract topic from question text
   */
  private extractTopic(question: string): string {
    // Simple extraction - in production, use NLP
    const topics = [
      "variables",
      "functions",
      "loops",
      "arrays",
      "objects",
      "closures",
    ];
    for (const topic of topics) {
      if (question.toLowerCase().includes(topic)) {
        return topic;
      }
    }
    return "general";
  }
}

export default new AdaptiveAlgorithmService();
