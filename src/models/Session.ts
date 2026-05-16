import mongoose, { Document, Schema } from "mongoose";

export interface IQuestionAttempt {
  questionId: string;
  question: string;
  options?: string[];
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
  timeSpent: number; // seconds
}

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  topic: string;
  subtopic: string;
  sessionType: "learning" | "quiz" | "revision";
  difficulty: "easy" | "medium" | "hard";
  startTime: Date;
  endTime?: Date;
  duration: number; // seconds
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number; // 0-100
  attempts: IQuestionAttempt[];
  feedbackSummary: string;
  nextRecommendation?: string;
  createdAt: Date;
}

const QuestionAttemptSchema = new Schema<IQuestionAttempt>({
  questionId: { type: String, required: true },
  question: { type: String, required: true },
  options: { type: [String] },
  userAnswer: { type: String, required: true },
  correctAnswer: { type: String, required: true },
  isCorrect: { type: Boolean, required: true },
  explanation: { type: String, required: true },
  timeSpent: { type: Number, required: true },
});

const SessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    topic: { type: String, required: true, index: true },
    subtopic: { type: String, required: true },
    sessionType: {
      type: String,
      enum: ["learning", "quiz", "revision"],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      required: true,
    },
    startTime: { type: Date, required: true },
    endTime: { type: Date },
    duration: { type: Number, default: 0 },
    totalQuestions: { type: Number, required: true },
    correctAnswers: { type: Number, required: true },
    accuracy: { type: Number, min: 0, max: 100, required: true },
    attempts: { type: [QuestionAttemptSchema], required: true },
    feedbackSummary: { type: String, required: true },
    nextRecommendation: { type: String },
  },
  { timestamps: true },
);

export const Session = mongoose.model<ISession>("Session", SessionSchema);
