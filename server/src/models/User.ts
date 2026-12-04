import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type UserRole = 'USER' | 'ADMIN';

export interface UserDocument extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER', required: true },
  },
  { timestamps: true },
);

// Index: `email` has a unique index (from schema definition) for fast login lookups and uniqueness enforcement.

export const UserModel: Model<UserDocument> =
  mongoose.models.User ?? mongoose.model<UserDocument>('User', userSchema);
