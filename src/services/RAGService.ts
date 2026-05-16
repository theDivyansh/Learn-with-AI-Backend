import { KnowledgeBase } from "../models/KnowledgeBase";

export interface IRAGDocument {
  id: string;
  content: string;
  topic: string;
  difficulty: string;
  relevanceScore: number;
}

export class RAGService {
  // Simplified embedding generation (in production, use proper embeddings API)
  private async generateEmbedding(text: string): Promise<number[]> {
    // Mock embedding - in production, use OpenAI embeddings API
    // Example: await this.client.embeddings.create({ model: 'text-embedding-3-small', input: text })
    const hash = this.simpleHash(text);
    const embedding: number[] = [];
    for (let i = 0; i < 384; i++) {
      embedding.push(Math.sin((hash + i) * 0.1) * 0.5 + 0.5);
    }
    return embedding;
  }

  // Store document with embedding
  async storeDocument(
    topic: string,
    subtopic: string,
    content: string,
    contentType: string,
    difficulty: string,
    keywords: string[],
  ): Promise<string> {
    try {
      const embedding = await this.generateEmbedding(content);

      const doc = await KnowledgeBase.create({
        topic,
        subtopic,
        content,
        contentType,
        embedding,
        difficulty,
        keywords,
      });

      return doc._id.toString();
    } catch (error) {
      console.error("Error storing document:", error);
      throw error;
    }
  }

  // Retrieve relevant documents based on query
  async retrieveRelevantDocuments(
    query: string,
    topic?: string,
    difficulty?: string,
    limit: number = 5,
  ): Promise<IRAGDocument[]> {
    try {
      // Build query filter
      const filter: any = {};
      if (topic) filter.topic = topic;
      if (difficulty) filter.difficulty = difficulty;

      // Retrieve documents matching criteria
      const documents = await KnowledgeBase.find(filter).limit(limit * 2);

      // Score based on keyword matching and relevance
      const queryTokens = query.toLowerCase().split(/\s+/);
      const scoredDocs = documents
        .map((doc) => {
          let score = 0;

          // Keyword matching
          queryTokens.forEach((token) => {
            if (doc.keywords.some((k) => k.toLowerCase().includes(token))) {
              score += 3;
            }
            if (doc.content.toLowerCase().includes(token)) {
              score += 1;
            }
          });

          // Content type boost for explanations and examples
          if (
            doc.contentType === "explanation" ||
            doc.contentType === "example"
          ) {
            score += 2;
          }

          return {
            id: doc._id.toString(),
            content: doc.content,
            topic: doc.topic,
            difficulty: doc.difficulty,
            relevanceScore: score,
          };
        })
        .sort((a, b) => b.relevanceScore - a.relevanceScore)
        .slice(0, limit);

      return scoredDocs;
    } catch (error) {
      console.error("Error retrieving documents:", error);
      return [];
    }
  }

  // Get context for prompt augmentation
  async getContextForPrompt(
    topic: string,
    query: string,
    userDifficulty: string,
  ): Promise<string> {
    try {
      const docs = await this.retrieveRelevantDocuments(
        query,
        topic,
        userDifficulty,
        3,
      );

      if (docs.length === 0) {
        return "";
      }

      return `
Context from knowledge base:
${docs.map((doc, i) => `[${i + 1}] ${doc.content}`).join("\n\n")}
      `.trim();
    } catch (error) {
      console.error("Error getting context:", error);
      return "";
    }
  }

  // Simple hash function for embedding generation
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  // Initialize sample knowledge base
  async initializeSampleKnowledgeBase(): Promise<void> {
    try {
      const count = await KnowledgeBase.countDocuments();
      if (count > 0) {
        console.log("Knowledge base already initialized");
        return;
      }

      const sampleDocs = [
        {
          topic: "JavaScript Basics",
          subtopic: "Variables and Data Types",
          content:
            "JavaScript variables are containers for storing data values. You can declare variables using const, let, or var. const and let are block-scoped, while var is function-scoped. Data types include: String, Number, Boolean, Object, Array, null, undefined, Symbol.",
          contentType: "explanation",
          difficulty: "beginner",
          keywords: ["variables", "const", "let", "var", "data types"],
        },
        {
          topic: "JavaScript Basics",
          subtopic: "Functions",
          content:
            "Functions are reusable blocks of code. You can define functions using function declarations, arrow functions, or function expressions. Arrow functions use => syntax and have lexical this binding. Functions can return values and accept parameters.",
          contentType: "explanation",
          difficulty: "beginner",
          keywords: ["functions", "arrow functions", "parameters", "return"],
        },
        {
          topic: "JavaScript Basics",
          subtopic: "Closures",
          content:
            "A closure is a function that has access to variables from its outer scope even after the outer function returns. Closures are created every time a function is created. They form the basis of data privacy and are essential for understanding JavaScript scoping.",
          contentType: "explanation",
          difficulty: "intermediate",
          keywords: ["closures", "scope", "privacy", "outer scope"],
        },
      ];

      for (const doc of sampleDocs) {
        await this.storeDocument(
          doc.topic,
          doc.subtopic,
          doc.content,
          doc.contentType,
          doc.difficulty,
          doc.keywords,
        );
      }

      console.log("Sample knowledge base initialized");
    } catch (error) {
      console.error("Error initializing knowledge base:", error);
    }
  }
}

export default new RAGService();
