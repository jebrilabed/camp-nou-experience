import express from 'express';
import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { UserModel } from '../src/models/index.js';
import { seedAdmin } from '../src/seeds/seedAdmin.js';
import { startTestReplSet } from './helpers/mongoTestDb.js';

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await startTestReplSet();
  await mongoose.connect(replSet.getUri());
  await UserModel.syncIndexes();
});

beforeEach(async () => {
  await UserModel.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

describe('Phase 2: Authentication & Authorization', () => {
  it('registers a user, hashes password with bcrypt, and never exposes passwordHash', async () => {
    const app = createApp();
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Leo Messi',
      email: 'Leo@Example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toMatchObject({
      fullName: 'Leo Messi',
      email: 'leo@example.com',
      role: 'USER',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const dbUser = await UserModel.findOne({ email: 'leo@example.com' }).select('+passwordHash');
    expect(dbUser).toBeTruthy();
    expect(dbUser!.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(dbUser!.passwordHash).not.toBe('Password123!');
  });

  it('rejects duplicate registration with 409 CONFLICT', async () => {
    const app = createApp();
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'User One',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'User Two',
      email: 'dup@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    const app = createApp();
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Pedri',
      email: 'pedri@example.com',
      password: 'StrongPassword99',
    });

    const bad = await request(app).post('/api/v1/auth/login').send({
      email: 'pedri@example.com',
      password: 'wrong-password',
    });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('UNAUTHORIZED');

    const ok = await request(app).post('/api/v1/auth/login').send({
      email: 'pedri@example.com',
      password: 'StrongPassword99',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user.email).toBe('pedri@example.com');
  });

  it('protects /auth/me and enforces role-based access control', async () => {
    const app = createApp();
    const roleApp = express();
    roleApp.get('/admin-only', requireAuth, requireRole('ADMIN'), (_req, res) => {
      res.json({ success: true, data: { ok: true } });
    });
    roleApp.use(errorHandler);

    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Regular User',
      email: 'user@example.com',
      password: 'Password123!',
    });
    const userToken = reg.body.data.token as string;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('user@example.com');

    const forbidden = await request(roleApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    // Seed admin via CLI helper and verify ADMIN access
    process.env.ADMIN_NAME = 'Admin Test';
    process.env.ADMIN_EMAIL = 'admin-test@example.com';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-test@example.com',
      password: 'AdminPassword123!',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe('ADMIN');

    const adminAllowed = await request(roleApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminLogin.body.data.token as string}`);
    expect(adminAllowed.status).toBe(200);
  });
});
