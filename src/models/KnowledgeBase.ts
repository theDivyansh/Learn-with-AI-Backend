import mongoose, { Document, Schema } from "mongoose";

export interface IKnowledgeBase extends Document {
  topic: string;
  subtopic: string;
  content: string;
  contentType: "explanation" | "example" | "definition" | "resource";
  embedding?: number[]; // Vector embedding
  difficulty: "beginner" | "intermediate" | "advanced";
  keywords: string[];
  references?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeBaseSchema = new Schema<IKnowledgeBase>(
  {
    topic: { type: String, required: true, index: true },
    subtopic: { type: String, required: true, index: true },
    content: { type: String, required: true },
    contentType: {
      type: String,
      enum: ["explanation", "example", "definition", "resource"],
      required: true,
    },
    embedding: { type: [Number] },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      required: true,
    },
    keywords: { type: [String], index: true },
    references: { type: [String] },
  },
  { timestamps: true },
);

export const KnowledgeBase = mongoose.model<IKnowledgeBase>(
  "KnowledgeBase",
  KnowledgeBaseSchema,
);
