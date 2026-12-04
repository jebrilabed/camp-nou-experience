import bcrypt from 'bcrypt';
import { z } from 'zod';
import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { UserModel } from '../models/index.js';

const adminEnvSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).default('Stadium Admin'),
  ADMIN_EMAIL: z.string().trim().email(),
  ADMIN_PASSWORD: z.string().min(10, 'ADMIN_PASSWORD must be at least 10 characters'),
});

export async function seedAdmin(): Promise<{ email: string; created: boolean }> {
  const parsed = adminEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid admin seed environment variables: ${details}`);
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;
  const email = ADMIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const existing = await UserModel.findOne({ email });
  if (existing) {
    existing.role = 'ADMIN';
    existing.fullName = ADMIN_NAME;
    existing.passwordHash = passwordHash;
    await existing.save();
    return { email, created: false };
  }

  await UserModel.create({
    fullName: ADMIN_NAME,
    email,
    passwordHash,
    role: 'ADMIN',
  });

  return { email, created: true };
}

const isDirectRun = process.argv[1]?.endsWith('seedAdmin.ts') || process.argv[1]?.endsWith('seedAdmin.js');
if (isDirectRun) {
  connectDb(env.MONGODB_URI)
    .then(() => seedAdmin())
    .then((res) => {
      console.log(`Admin account ${res.created ? 'created' : 'updated'}: ${res.email}`);
      return disconnectDb();
    })
    .catch((err) => {
      console.error('Admin seed failed:', err);
      process.exit(1);
    });
}
