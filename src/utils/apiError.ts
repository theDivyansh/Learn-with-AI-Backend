/**
 * Custom API Error Class
 * Extends native Error with HTTP status codes
 * Enables consistent error handling across the application
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  /**
   * Create a new API Error
   * @param statusCode - HTTP status code
   * @param message - Error message
   * @param isOperational - Whether this is an operational error (predictable)
   */
  constructor(
    statusCode: number,
    message: string,
    isOperational: boolean = true,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    // Maintains proper stack trace for where our error was thrown
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Convert error to JSON response
   */
  toJSON() {
    return {
      statusCode: this.statusCode,
      message: this.message,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Common HTTP Error Factory Functions
 * Provides convenient methods for common error scenarios
 */
export const HttpErrors = {
  /**
   * 400 Bad Request
   */
  badRequest: (message: string = "Bad Request") => {
    return new ApiError(400, message);
  },

  /**
   * 401 Unauthorized
   */
  unauthorized: (message: string = "Unauthorized") => {
    return new ApiError(401, message);
  },

  /**
   * 403 Forbidden
   */
  forbidden: (message: string = "Forbidden") => {
    return new ApiError(403, message);
  },

  /**
   * 404 Not Found
   */
  notFound: (message: string = "Not Found") => {
    return new ApiError(404, message);
  },

  /**
   * 409 Conflict (e.g., email already exists)
   */
  conflict: (message: string = "Conflict") => {
    return new ApiError(409, message);
  },

  /**
   * 422 Unprocessable Entity (validation error)
   */
  unprocessableEntity: (message: string = "Unprocessable Entity") => {
    return new ApiError(422, message);
  },

  /**
   * 429 Too Many Requests
   */
  tooManyRequests: (message: string = "Too Many Requests") => {
    return new ApiError(429, message);
  },

  /**
   * 500 Internal Server Error
   */
  internalServerError: (message: string = "Internal Server Error") => {
    return new ApiError(500, message, false);
  },
};
