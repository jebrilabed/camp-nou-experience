import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  BookingModel,
  MatchModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
} from '../src/models/index.js';
import { seedDemoData } from '../src/seeds/seedData.js';
import { generateSecureToken, hashToken, verifyTokenHash } from '../src/utils/crypto.js';
import { startTestReplSet } from './helpers/mongoTestDb.js';

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await startTestReplSet();
  await mongoose.connect(replSet.getUri());
  await Promise.all([
    MatchModel.syncIndexes(),
    StadiumSectionModel.syncIndexes(),
    SeatInventoryLockModel.syncIndexes(),
    BookingModel.syncIndexes(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

describe('Phase 1: Foundation, Models, Indexes & Seeds', () => {
  it('serves /health', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok', service: 'camp-nou-tickets-server' },
    });
  });

  it('generates and verifies cryptographic guest tokens via SHA-256 hash', () => {
    const token = generateSecureToken();
    expect(token).toHaveLength(64);
    const digest = hashToken(token);
    expect(digest).not.toBe(token);
    expect(verifyTokenHash(token, digest)).toBe(true);
    expect(verifyTokenHash(generateSecureToken(), digest)).toBe(false);
  });

  it('seeds 5 demo matches and 36 illustrative sections idempotently', async () => {
    const first = await seedDemoData({ seedLocks: true });
    expect(first.matchesCount).toBe(5);
    expect(first.sectionsCount).toBe(36);
    expect(first.locksInserted).toBeGreaterThan(0);

    const second = await seedDemoData({ seedLocks: true });
    expect(second.matchesCount).toBe(5);
    expect(second.sectionsCount).toBe(36);
    expect(second.locksInserted).toBe(0);
  });

  it('enforces unique seat lock per match while allowing same seat on another match', async () => {
    const m1 = await MatchModel.findOne({ code: 'm1' });
    const m2 = await MatchModel.findOne({ code: 'm2' });
    expect(m1).toBeTruthy();
    expect(m2).toBeTruthy();

    await SeatInventoryLockModel.create({
      matchId: m1!._id,
      sectionCode: '999',
      row: 1,
      seat: 1,
      state: 'BOOKED',
      expiresAt: null,
    });

    // Same seat on different match succeeds
    await expect(
      SeatInventoryLockModel.create({
        matchId: m2!._id,
        sectionCode: '999',
        row: 1,
        seat: 1,
        state: 'BOOKED',
        expiresAt: null,
      }),
    ).resolves.toBeTruthy();

    // Duplicate seat on same match fails with E11000
    await expect(
      SeatInventoryLockModel.create({
        matchId: m1!._id,
        sectionCode: '999',
        row: 1,
        seat: 1,
        state: 'HELD',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).rejects.toThrow(/E11000/);
  });
});
