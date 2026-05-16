import { Request, Response } from "express";
import LLMService from "../services/LLMService";
import RAGService from "../services/RAGService";
import AdaptiveAlgorithmService from "../services/AdaptiveAlgorithmService";
import { User } from "../models/User";
import { Session } from "../models/Session";
import { v4 as uuidv4 } from "uuid";

export class ContentController {
  async generateContent(req: Request, res: Response): Promise<void> {
    try {
      const { userId, topic, subtopic, contentType } = req.body;

      console.log("🔍 Generating content:", {
        userId,
        topic,
        subtopic,
        contentType,
      });

      // Validate required fields
      if (!userId || !topic || !contentType) {
        res
          .status(400)
          .json({
            error: "Missing required fields: userId, topic, contentType",
          });
        return;
      }

      // Get user profile
      const user = await User.findById(userId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      console.log("👤 User found:", user.name);

      // Get RAG context
      console.log("📚 Fetching RAG context...");
      const ragContext = await RAGService.getContextForPrompt(
        topic,
        subtopic || topic,
        user.proficiencyLevel,
      );
      console.log("✅ RAG context retrieved, length:", ragContext.length);

      let content: string;

      if (contentType === "explanation") {
        console.log("📝 Generating explanation...");
        content = await LLMService.generateExplanation(
          `${topic} - ${subtopic || "Overview"}`,
          user.proficiencyLevel,
          ragContext,
        );
        console.log("✅ Explanation generated, length:", content.length);

        res.json({
          contentType: "explanation",
          topic,
          subtopic,
          content,
        });
      } else if (contentType === "quiz") {
        console.log("❓ Generating quiz...");
        const difficulty = req.body.difficulty || "medium";
        const questionCount = req.body.questionCount || 5;

        const questions = await LLMService.generateQuiz(
          `${topic} - ${subtopic || "Overview"}`,
          difficulty,
          questionCount,
          ragContext,
        );
        console.log("✅ Quiz generated, questions:", questions.length);

        res.json({
          contentType: "quiz",
          topic,
          subtopic,
          difficulty,
          questions: questions.map((q) => ({
            id: uuidv4(),
            question: q.question,
            options: q.options,
            hint: q.hint,
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
          })),
        });
      } else {
        res.status(400).json({ error: "Invalid content type" });
      }
    } catch (error) {
      console.error("❌ Content generation error:", error);
      res.status(500).json({
        error: (error as Error).message,
        stack:
          process.env.NODE_ENV === "development"
            ? (error as Error).stack
            : undefined,
      });
    }
  }

  /**
   * Submit quiz answers and get evaluation
   */
  async submitAnswers(req: Request, res: Response): Promise<void> {
    try {
      const { userId, topic, subtopic, difficulty, answers } = req.body;

      const user = await User.findById(userId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const startTime = new Date(req.body.startTime || Date.now());
      const endTime = new Date();
      const duration = Math.round(
        (endTime.getTime() - startTime.getTime()) / 1000,
      );

      // Evaluate each answer
      let correctCount = 0;
      const evaluatedAttempts: any[] = [];

      for (const answer of answers) {
        const evaluation = await LLMService.evaluateAnswer(
          answer.question,
          answer.userAnswer,
          answer.correctAnswer,
          answer.explanation,
        );

        if (evaluation.isCorrect) {
          correctCount++;
        }

        evaluatedAttempts.push({
          questionId: answer.id,
          question: answer.question,
          userAnswer: answer.userAnswer,
          correctAnswer: answer.correctAnswer,
          isCorrect: evaluation.isCorrect,
          explanation: evaluation.feedback,
          timeSpent: answer.timeSpent || Math.round(duration / answers.length),
        });
      }

      const accuracy = Math.round((correctCount / answers.length) * 100);

      // Update user performance metrics
      await AdaptiveAlgorithmService.updatePerformanceMetrics(
        userId,
        topic,
        accuracy,
        duration,
      );

      // Generate adaptive recommendation
      const adaptive = await AdaptiveAlgorithmService.generateAdaptiveSettings(
        userId,
        topic,
        accuracy,
      );

      // Generate next topic recommendation
      const nextRecommendation =
        await AdaptiveAlgorithmService.getNextTopicRecommendation(
          userId,
          topic,
        );

      // Create session record
      const session = await Session.create({
        userId,
        topic,
        subtopic,
        sessionType: "quiz",
        difficulty,
        startTime,
        endTime,
        duration,
        totalQuestions: answers.length,
        correctAnswers: correctCount,
        accuracy,
        attempts: evaluatedAttempts,
        feedbackSummary: this.generateFeedback(
          accuracy,
          correctCount,
          answers.length,
        ),
        nextRecommendation: nextRecommendation.topic,
      });

      res.json({
        sessionId: session._id,
        accuracy,
        correctAnswers: correctCount,
        totalQuestions: answers.length,
        attempts: evaluatedAttempts,
        adaptive,
        nextRecommendation,
      });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  /**
   * Get adaptive next content
   */
  async getAdaptiveNext(req: Request, res: Response): Promise<void> {
    try {
      const { userId, topic } = req.query;

      const adaptive = await AdaptiveAlgorithmService.generateAdaptiveSettings(
        userId as any,
        topic as string,
        0,
      );

      const nextRecommendation =
        await AdaptiveAlgorithmService.getNextTopicRecommendation(
          userId as any,
          topic as string,
        );

      res.json({
        adaptive,
        nextRecommendation,
      });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  }

  private generateFeedback(
    accuracy: number,
    correct: number,
    total: number,
  ): string {
    if (accuracy >= 90) {
      return `Excellent! You got ${correct}/${total} correct. You have mastered this topic!`;
    } else if (accuracy >= 75) {
      return `Great job! You got ${correct}/${total} correct. Keep practicing to improve further.`;
    } else if (accuracy >= 60) {
      return `Good effort! You got ${correct}/${total} correct. Review the weak areas and try again.`;
    } else {
      return `You got ${correct}/${total} correct. Let's review the concepts and try a simpler difficulty level.`;
    }
  }
}

export default new ContentController();
