import { z } from "zod";

/**
 * Password Validation Rules
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(
    /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
    "Password must contain at least one special character",
  );

/**
 * Email Validation Schema
 */
const emailSchema = z
  .string()
  .email("Invalid email address")
  .toLowerCase()
  .trim();

/**
 * Name Validation Schema
 */
const nameSchema = z
  .string()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must not exceed 100 characters")
  .trim();

// ============= SIGNUP VALIDATION =============

export const signupSchema = z.object({
  body: z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    proficiencyLevel: z
      .enum(["beginner", "intermediate", "advanced"])
      .optional()
      .default("beginner"),
    learningStyle: z
      .enum(["visual", "auditory", "kinesthetic", "reading-writing"])
      .optional()
      .default("visual"),
    timezone: z.string().optional().default("UTC"),
    interests: z.array(z.string()).optional().default([]),
  }),
});

/**
 * Signup Request Type
 */
export type SignupRequest = z.infer<typeof signupSchema>;

/**
 * Signup Validation with password confirmation
 */
export const validateSignup = (data: any) => {
  const parsed = signupSchema.parse(data);

  // Check if passwords match
  if (parsed.body.password !== parsed.body.confirmPassword) {
    throw new z.ZodError([
      {
        code: "custom",
        message: "Passwords do not match",
        path: ["body", "confirmPassword"],
      },
    ]);
  }

  return parsed.body;
};

// ============= LOGIN VALIDATION =============

export const loginSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, "Password is required"),
    rememberMe: z.boolean().optional().default(false),
  }),
});

/**
 * Login Request Type
 */
export type LoginRequest = z.infer<typeof loginSchema>;

/**
 * Login Validation
 */
export const validateLogin = (data: any) => {
  return loginSchema.parse(data).body;
};

// ============= PASSWORD CHANGE VALIDATION =============

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  }),
});

/**
 * Change Password Request Type
 */
export type ChangePasswordRequest = z.infer<typeof changePasswordSchema>;

/**
 * Change Password Validation
 */
export const validateChangePassword = (data: any) => {
  const parsed = changePasswordSchema.parse(data).body;

  if (parsed.newPassword !== parsed.confirmPassword) {
    throw new z.ZodError([
      {
        code: "custom",
        message: "New passwords do not match",
        path: ["body", "confirmPassword"],
      },
    ]);
  }

  return parsed;
};

// ============= PROFILE UPDATE VALIDATION =============

export const updateProfileSchema = z.object({
  body: z.object({
    name: nameSchema.optional(),
    proficiencyLevel: z
      .enum(["beginner", "intermediate", "advanced"])
      .optional(),
    learningStyle: z
      .enum(["visual", "auditory", "kinesthetic", "reading-writing"])
      .optional(),
    timezone: z.string().optional(),
    interests: z.array(z.string()).optional(),
    avatar: z.string().url().optional(),
  }),
});

/**
 * Update Profile Request Type
 */
export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>;

/**
 * Update Profile Validation
 */
export const validateUpdateProfile = (data: any) => {
  return updateProfileSchema.parse(data).body;
};

// ============= VALIDATION ERROR HANDLER =============

/**
 * Format Zod validation errors for API response
 */
export const formatValidationError = (error: z.ZodError) => {
  return {
    statusCode: 422,
    message: "Validation failed",
    errors: error.errors.map((err) => ({
      field: err.path.join("."),
      message: err.message,
      code: err.code,
    })),
  };
};
