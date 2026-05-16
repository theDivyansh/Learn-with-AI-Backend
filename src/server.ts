import dotenv from "dotenv";

// Load environment variables FIRST before any other imports
dotenv.config();

import express, { Express, Request, Response } from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import "express-async-errors";

// Load routes
import userRoutes from "./routes/users";
import contentRoutes from "./routes/content";
import progressRoutes from "./routes/progress";
import authRoutes from "./routes/auth";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler";
import RAGService from "./services/RAGService";

const app: Express = express();
const PORT = process.env.PORT || 5000;

// ============= MIDDLEWARE =============

// Security
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:3000" }));

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Compression
app.use(compression());

// Logging
app.use(morgan("combined"));

// ============= DATABASE =============

async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/adaptive-learning",
    );
    console.log("✅ MongoDB connected");

    // Initialize sample knowledge base
    await RAGService.initializeSampleKnowledgeBase();
  } catch (error) {
    console.error("❌ MongoDB connection error:", error);
    // Don't exit, allow server to start in limited mode
    throw error;
  }
}

// ============= ROUTES =============

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});

// Authentication routes (public & protected)
app.use("/api/auth", authRoutes);

// User routes
app.use("/api/users", userRoutes);

// Content routes
app.use("/api/content", contentRoutes);

// Progress routes
app.use("/api/progress", progressRoutes);

// ============= ERROR HANDLING =============

// Global error handler (must be last middleware)
app.use(globalErrorHandler);

// 404 handler (alternative approach)
app.use(notFoundHandler);

// ============= SERVER STARTUP =============

async function startServer(): Promise<void> {
  try {
    // Try to connect to MongoDB, but don't block server startup if it fails
    try {
      await connectDatabase();
    } catch (dbError) {
      console.warn(
        "⚠️  Database connection failed, server will run in limited mode",
      );
    }

    app.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════════════════╗
║    🎓 Adaptive Learning Agent - Backend Server        ║
╚════════════════════════════════════════════════════════╝

📍 Server: http://localhost:${PORT}
🔌 API Base: http://localhost:${PORT}/api
📊 Health: http://localhost:${PORT}/api/health

API Endpoints:
  � Authentication:
     POST   /api/auth/signup          - Register new user
     POST   /api/auth/login           - Login user
     GET    /api/auth/me              - Get current user
     POST   /api/auth/logout          - Logout user
     POST   /api/auth/change-password - Change password

  👤 Users:
     GET    /api/users/:userId        - Get user profile
     PATCH  /api/users/profile        - Update preferences
     PATCH  /api/users/me             - Update authenticated user
     POST   /api/users/deactivate     - Deactivate account

  📚 Content:
     POST   /api/content/generate        - Generate content
     POST   /api/content/submit-answers  - Submit answers
     GET    /api/content/adaptive-next   - Get next topic

  📈 Progress:
     GET    /api/progress/dashboard/:userId   - Dashboard
     GET    /api/progress/:userId/all         - All progress
     GET    /api/progress (with query)        - Topic progress
     GET    /api/progress/:userId/sessions    - Session history

🔑 Authentication:
   All protected endpoints require: Authorization: Bearer <token>
   See docs/AUTH_DOCUMENTATION.md for full details

Ready to learn! 🚀
      `);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
