import mongoose, { Document, Schema } from "mongoose";

export interface IWeakArea {
  topic: string;
  failureCount: number;
  lastAttempt: Date;
  severity: "low" | "medium" | "high";
}

export interface ILearningProgress extends Document {
  userId: mongoose.Types.ObjectId;
  topic: string;
  subtopic: string;
  totalAttempts: number;
  correctAttempts: number;
  accuracy: number; // 0-100
  averageTime: number; // seconds
  lastSessionDate: Date;
  streakDays: number;
  difficulty: "easy" | "medium" | "hard";
  weakAreas: IWeakArea[];
  strengths: string[];
  timeSpent: number; // total minutes
  createdAt: Date;
  updatedAt: Date;
}

const WeakAreaSchema = new Schema<IWeakArea>({
  topic: { type: String, required: true },
  failureCount: { type: Number, default: 0 },
  lastAttempt: { type: Date, default: Date.now },
  severity: { type: String, enum: ["low", "medium", "high"], default: "low" },
});

const LearningProgressSchema = new Schema<ILearningProgress>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    topic: { type: String, required: true, index: true },
    subtopic: { type: String, required: true },
    totalAttempts: { type: Number, default: 0 },
    correctAttempts: { type: Number, default: 0 },
    accuracy: { type: Number, min: 0, max: 100, default: 0 },
    averageTime: { type: Number, default: 0 },
    lastSessionDate: { type: Date },
    streakDays: { type: Number, default: 0 },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "easy",
    },
    weakAreas: { type: [WeakAreaSchema], default: [] },
    strengths: { type: [String], default: [] },
    timeSpent: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const LearningProgress = mongoose.model<ILearningProgress>(
  "LearningProgress",
  LearningProgressSchema,
);
