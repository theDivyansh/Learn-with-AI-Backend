import OpenAI from "openai";

export interface IGeneratedContent {
  type: "explanation" | "quiz";
  content: string;
  questions?: IGeneratedQuestion[];
  difficulty: string;
}

export interface IGeneratedQuestion {
  id: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  hint: string;
}

export class LLMService {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  // Generate adaptive explanation based on user level
  async generateExplanation(
    topic: string,
    proficiencyLevel: "beginner" | "intermediate" | "advanced",
    context: string,
  ): Promise<string> {
    const prompt = this.buildExplanationPrompt(
      topic,
      proficiencyLevel,
      context,
    );

    const response = await this.client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 1500,
    });

    return response.choices[0]?.message?.content || "";
  }

  // Generate quiz questions with multiple difficulty levels
  async generateQuiz(
    topic: string,
    difficulty: "easy" | "medium" | "hard",
    questionCount: number = 5,
    context: string = "",
  ): Promise<IGeneratedQuestion[]> {
    const prompt = this.buildQuizPrompt(
      topic,
      difficulty,
      questionCount,
      context,
    );

    const response = await this.client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.8,
      max_tokens: 2000,
      response_format: { type: "json_object" },
    });

    try {
      const content = response.choices[0]?.message?.content || "{}";
      const parsed = JSON.parse(content);
      return parsed.questions || [];
    } catch (error) {
      console.error("Failed to parse quiz response:", error);
      return [];
    }
  }

  // Evaluate user answer with detailed feedback
  async evaluateAnswer(
    question: string,
    userAnswer: string,
    correctAnswer: string,
    _explanation: string,
  ): Promise<{ isCorrect: boolean; feedback: string; score: number }> {
    const prompt = this.buildEvaluationPrompt(
      question,
      userAnswer,
      correctAnswer,
    );

    const response = await this.client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      max_tokens: 800,
      response_format: { type: "json_object" },
    });

    try {
      const content = response.choices[0]?.message?.content || "{}";
      return JSON.parse(content);
    } catch (error) {
      console.error("Failed to parse evaluation response:", error);
      return {
        isCorrect: userAnswer.toLowerCase() === correctAnswer.toLowerCase(),
        feedback: "Unable to evaluate at this moment.",
        score: 0,
      };
    }
  }

  // Generate next topic recommendation based on performance
  async generateAdaptiveRecommendation(
    userProfile: {
      proficiencyLevel: string;
      accuracy: number;
      weakAreas: string[];
      strengths: string[];
    },
    currentTopic: string,
  ): Promise<string> {
    const prompt = `
Based on the user profile:
- Current Level: ${userProfile.proficiencyLevel}
- Overall Accuracy: ${userProfile.accuracy}%
- Weak Areas: ${userProfile.weakAreas.join(", ")}
- Strengths: ${userProfile.strengths.join(", ")}
- Currently Learning: ${currentTopic}

Recommend the next learning topic or revision area. Be specific and actionable.
Respond in JSON format: { "recommendedTopic": "...", "reason": "...", "difficulty": "easy|medium|hard" }
    `;

    const response = await this.client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.6,
      max_tokens: 500,
      response_format: { type: "json_object" },
    });

    try {
      const content = response.choices[0]?.message?.content || "{}";
      return content;
    } catch (error) {
      console.error("Failed to parse recommendation:", error);
      return JSON.stringify({
        recommendedTopic: "Continue with current topic",
        reason: "Unable to generate recommendation",
        difficulty: "medium",
      });
    }
  }

  private buildExplanationPrompt(
    topic: string,
    proficiencyLevel: string,
    context: string,
  ): string {
    const levelGuides = {
      beginner:
        "Use simple language, real-world examples, avoid jargon. Use metaphors and analogies.",
      intermediate:
        "Balance technical accuracy with clarity. Include some advanced concepts but explain them well.",
      advanced:
        "Use technical terminology, discuss edge cases, advanced patterns, and optimizations.",
    };

    return `
You are an expert educator. Create a clear, engaging explanation for the following topic.

Topic: ${topic}
Student Level: ${proficiencyLevel}
Level Guidelines: ${levelGuides[proficiencyLevel as keyof typeof levelGuides]}
Previous Context: ${context}

Requirements:
1. Structure with clear sections (Introduction, Key Concepts, Examples, Common Mistakes)
2. Include 2-3 practical examples
3. Adapt complexity to the proficiency level
4. Make it engaging and memorable
5. End with a summary

Provide ONLY the explanation, no additional commentary.
    `;
  }

  private buildQuizPrompt(
    topic: string,
    difficulty: string,
    questionCount: number,
    context: string,
  ): string {
    const difficultyGuides = {
      easy: "Direct recall, single concepts, straightforward scenarios",
      medium:
        "Application of concepts, connecting 2-3 ideas, practical scenarios",
      hard: "Analysis, synthesis, real-world complex problems, edge cases",
    };

    return `
Generate ${questionCount} quiz questions on "${topic}" at "${difficulty}" level.

Context: ${context}
Difficulty Description: ${difficultyGuides[difficulty as keyof typeof difficultyGuides]}

Return ONLY valid JSON in this exact format:
{
  "questions": [
    {
      "id": "q1",
      "question": "...",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "A",
      "explanation": "Why this is correct and why others are wrong",
      "hint": "A helpful hint without spoiling the answer"
    }
  ]
}

Ensure:
- Questions are clear and unambiguous
- All options are plausible
- Explanations are educational
- Questions test understanding, not memorization
    `;
  }

  private buildEvaluationPrompt(
    question: string,
    userAnswer: string,
    correctAnswer: string,
  ): string {
    return `
Evaluate this answer:

Question: ${question}
User's Answer: ${userAnswer}
Correct Answer: ${correctAnswer}

Return ONLY valid JSON in this format:
{
  "isCorrect": true/false,
  "feedback": "Constructive feedback",
  "score": 0-100
}

Provide encouraging but honest feedback that helps learning.
    `;
  }
}

export default new LLMService();
