import type { Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import { AppError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

export async function register(req: Request, res: Response): Promise<void> {
  const result = await authService.registerUser(req.body as RegisterInput);
  sendSuccess(res, result, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authService.loginUser(req.body as LoginInput);
  sendSuccess(res, result, 200);
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const user = await authService.getCurrentUser(req.user.userId);
  sendSuccess(res, { user }, 200);
}
