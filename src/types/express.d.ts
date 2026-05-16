/**
 * TypeScript type augmentation for Express Request
 * Allows TypeScript to recognize custom properties added to req object
 */

declare global {
  namespace Express {
    interface Request {
      /**
       * Authenticated user information
       * Set by authenticateUser middleware
       */
      user?: {
        userId: string;
        email: string;
        role: "user" | "admin" | "teacher";
      };

      /**
       * JWT token string
       * Extracted from Authorization header
       */
      token?: string;

      /**
       * Request ID for tracing
       */
      id?: string;

      /**
       * User IP address
       */
      ipAddress?: string;
    }
  }
}

export {};
