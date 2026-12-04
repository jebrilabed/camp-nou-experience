import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type UserDocument, type UserRole } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

const BCRYPT_ROUNDS = 12;

export interface SafeUserDto {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResponseDto {
  token: string;
  user: SafeUserDto;
}

function toSafeUser(user: UserDocument): SafeUserDto {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signToken(user: UserDocument): string {
  const payload = {
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export async function registerUser(input: RegisterInput): Promise<AuthResponseDto> {
  const existing = await UserModel.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await UserModel.create({
    fullName: input.fullName,
    email: input.email,
    passwordHash,
    role: 'USER',
  });

  return {
    token: signToken(user),
    user: toSafeUser(user),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResponseDto> {
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  return {
    token: signToken(user),
    user: toSafeUser(user),
  };
}

export async function getCurrentUser(userId: string): Promise<SafeUserDto> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  return toSafeUser(user);
}
