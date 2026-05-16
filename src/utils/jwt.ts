import jwt from "jsonwebtoken";

/**
 * JWT Token Payload Interface
 * Contains essential user information encoded in the token
 */
export interface TokenPayload {
  userId: string;
  email: string;
  role: "user" | "admin" | "teacher";
  iat?: number;
  exp?: number;
}

/**
 * Generate JWT Access Token
 * Expires in 7 days by default
 * @param userId - MongoDB user ID
 * @param email - User email
 * @param role - User role
 * @returns JWT token string
 */
export const generateAccessToken = (
  userId: string,
  email: string,
  role: "user" | "admin" | "teacher",
): string => {
  const secret = process.env.JWT_SECRET || "fallback-secret-key";
  const expiresIn = process.env.JWT_EXPIRE || "7d";

  return jwt.sign(
    {
      userId,
      email,
      role,
    },
    secret as any,
    {
      expiresIn,
      algorithm: "HS256",
    } as any,
  );
};

/**
 * Generate JWT Refresh Token
 * Expires in 30 days by default
 * Used to obtain new access tokens
 * @param userId - MongoDB user ID
 * @returns JWT refresh token string
 */
export const generateRefreshToken = (userId: string): string => {
  const secret = process.env.REFRESH_TOKEN_SECRET || "fallback-refresh-secret";
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRE || "30d";

  return jwt.sign(
    { userId },
    secret as any,
    {
      expiresIn,
      algorithm: "HS256",
    } as any,
  );
};

/**
 * Verify JWT Access Token
 * Throws error if token is invalid or expired
 * @param token - JWT token string
 * @returns Decoded token payload
 */
export const verifyAccessToken = (token: string): TokenPayload => {
  try {
    const secret = process.env.JWT_SECRET || "fallback-secret-key";
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    }) as TokenPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error("Token has expired");
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error("Invalid token");
    }
    throw error;
  }
};

/**
 * Verify JWT Refresh Token
 * @param token - JWT refresh token string
 * @returns Decoded token payload
 */
export const verifyRefreshToken = (token: string): { userId: string } => {
  try {
    const secret =
      process.env.REFRESH_TOKEN_SECRET || "fallback-refresh-secret";
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    }) as { userId: string };
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error("Refresh token has expired");
    }
    throw new Error("Invalid refresh token");
  }
};

/**
 * Decode JWT without verification
 * Used for extracting token information for logging/debugging
 * @param token - JWT token string
 * @returns Decoded payload or null
 */
export const decodeToken = (token: string): TokenPayload | null => {
  try {
    return jwt.decode(token) as TokenPayload | null;
  } catch {
    return null;
  }
};
