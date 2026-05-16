import mongoose, { Document, Schema } from "mongoose";
import bcryptjs from "bcryptjs";

export interface IUser extends Document {
  // Authentication
  email: string;
  password: string;
  name: string;
  avatar?: string;
  role: "user" | "admin" | "teacher";

  // Learning Profile
  proficiencyLevel: "beginner" | "intermediate" | "advanced";
  learningStyle: "visual" | "auditory" | "kinesthetic" | "reading-writing";
  interests: string[];
  timezone: string;

  // Account Status
  isEmailVerified: boolean;
  isActive: boolean;
  lastLogin?: Date;

  // Methods
  comparePassword(candidatePassword: string): Promise<boolean>;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    // Authentication
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please provide a valid email",
      ],
      index: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false, // Don't return password by default
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    avatar: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: {
        values: ["user", "admin", "teacher"],
        message: "Role must be user, admin, or teacher",
      },
      default: "user",
    },

    // Learning Profile
    proficiencyLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    learningStyle: {
      type: String,
      enum: ["visual", "auditory", "kinesthetic", "reading-writing"],
      default: "visual",
    },
    interests: { type: [String], default: [] },
    timezone: { type: String, default: "UTC" },

    // Account Status
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// ============= INDEXES =============
UserSchema.index({ email: 1 });
UserSchema.index({ createdAt: -1 });

// ============= MIDDLEWARE =============

/**
 * Hash password before saving if modified
 * This ensures passwords are never stored in plain text
 */
UserSchema.pre("save", async function (next) {
  // Only hash if password is modified or new
  if (!this.isModified("password")) {
    return next();
  }

  try {
    const salt = await bcryptjs.genSalt(10);
    this.password = await bcryptjs.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// ============= METHODS =============

/**
 * Compare provided password with hashed password in database
 * Used during login to verify credentials
 */
UserSchema.methods.comparePassword = async function (
  candidatePassword: string,
): Promise<boolean> {
  return await bcryptjs.compare(candidatePassword, this.password);
};

/**
 * Remove sensitive fields before returning user
 */
UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const User = mongoose.model<IUser>("User", UserSchema);
