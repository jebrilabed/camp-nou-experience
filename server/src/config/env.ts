import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/camp-nou-tickets?replicaSet=rs0'),
  JWT_SECRET: z.string().min(16).default('dev-insecure-secret-change-in-production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  HOLD_DURATION_MINUTES: z.coerce.number().int().positive().default(10),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_SECRET === 'dev-insecure-secret-change-in-production') {
    throw new Error('JWT_SECRET must be explicitly set in production');
  }
  return parsed.data;
}

export const env = loadEnv();
