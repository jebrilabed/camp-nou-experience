import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  MatchModel,
  SeatHoldModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
} from '../src/models/index.js';
import { seedDemoData } from '../src/seeds/seedData.js';
import { startTestReplSet } from './helpers/mongoTestDb.js';

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await startTestReplSet();
  await mongoose.connect(replSet.getUri());
  await Promise.all([
    MatchModel.syncIndexes(),
    StadiumSectionModel.syncIndexes(),
    SeatHoldModel.syncIndexes(),
    SeatInventoryLockModel.syncIndexes(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    SeatHoldModel.deleteMany({}),
    SeatInventoryLockModel.deleteMany({}),
  ]);
  await seedDemoData({ seedLocks: false });
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

describe('Phase 3: Matches, Sections, Seat Availability & Atomic Holds', () => {
  it('lists 5 demo matches and 36 sections with computed prices', async () => {
    const app = createApp();
    const matchesRes = await request(app).get('/api/v1/matches');
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.data).toHaveLength(5);

    const sectionsRes = await request(app).get('/api/v1/matches/m1/sections');
    expect(sectionsRes.status).toBe(200);
    expect(sectionsRes.body.data.sections).toHaveLength(36);
    const sec103 = sectionsRes.body.data.sections.find((s: { sectionCode: string }) => s.sectionCode === '103');
    expect(sec103.stats.total).toBe(192);
    expect(sec103.stats.free).toBe(192);
    expect(sec103.stats.price).toBe(510); // round((185 * 1.3 * 1.9 * 1.12)/5)*5 = 510
  });

  it('enforces max 6 seats on the backend', async () => {
    const app = createApp();
    const seats = Array.from({ length: 7 }, (_, i) => ({ sectionCode: '103', row: 0, seat: i }));
    const res = await request(app).post('/api/v1/reservations/hold').send({ matchId: 'm1', seats });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MAX_SEATS_EXCEEDED');
  });

  it('creates a 10-minute guest hold, returns guestToken, and blocks unauthorized release', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/reservations/hold')
      .send({
        matchId: 'm1',
        seats: [
          { sectionCode: '103', row: 0, seat: 0 },
          { sectionCode: '103', row: 0, seat: 1 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.guestToken).toBeTruthy();
    const { hold, guestToken } = res.body.data;
    expect(hold.subtotal).toBe(1020);
    expect(hold.serviceFee).toBe(8);
    expect(hold.totalAmount).toBe(1028);

    // Seat map reflects the 2 held seats
    const seatMap = await request(app).get('/api/v1/matches/m1/sections/103/seats');
    expect(seatMap.status).toBe(200);
    expect(seatMap.body.data.takenSeats).toHaveLength(2);

    // Unauthorized release without token -> 403
    const badRelease = await request(app).delete(`/api/v1/reservations/${hold.id}`);
    expect(badRelease.status).toBe(403);

    // Authorized release with guestToken -> 200 and frees seats
    const okRelease = await request(app)
      .delete(`/api/v1/reservations/${hold.id}`)
      .set('x-guest-token', guestToken);
    expect(okRelease.status).toBe(200);

    const seatMapAfter = await request(app).get('/api/v1/matches/m1/sections/103/seats');
    expect(seatMapAfter.body.data.takenSeats).toHaveLength(0);
  });

  it('prevents partial hold when one seat is already held (atomic rollback) and handles concurrency', async () => {
    const app = createApp();
    // User A holds seat (0,0)
    const holdA = await request(app)
      .post('/api/v1/reservations/hold')
      .send({ matchId: 'm1', seats: [{ sectionCode: '103', row: 0, seat: 0 }] });
    expect(holdA.status).toBe(201);

    // User B tries to hold (0,0) AND (0,1) -> must fail 409 and NOT lock (0,1)
    const holdB = await request(app)
      .post('/api/v1/reservations/hold')
      .send({
        matchId: 'm1',
        seats: [
          { sectionCode: '103', row: 0, seat: 0 },
          { sectionCode: '103', row: 0, seat: 1 },
        ],
      });
    expect(holdB.status).toBe(409);
    expect(holdB.body.error.code).toBe('SEAT_UNAVAILABLE');

    const seatMap = await request(app).get('/api/v1/matches/m1/sections/103/seats');
    expect(seatMap.body.data.takenSeats).toEqual([{ row: 0, seat: 0, state: 'HELD' }]);

    // Simultaneous race for (2,2): exactly one succeeds, one gets 409
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/reservations/hold')
        .send({ matchId: 'm1', seats: [{ sectionCode: '103', row: 2, seat: 2 }] }),
      request(app)
        .post('/api/v1/reservations/hold')
        .send({ matchId: 'm1', seats: [{ sectionCode: '103', row: 2, seat: 2 }] }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('reclaims expired holds automatically without relying on MongoDB TTL deletion', async () => {
    const app = createApp();
    const res1 = await request(app)
      .post('/api/v1/reservations/hold')
      .send({ matchId: 'm1', seats: [{ sectionCode: '103', row: 5, seat: 5 }] });
    expect(res1.status).toBe(201);
    const holdId = res1.body.data.hold.id;

    // Force-expire the hold and lock in DB (simulating 10+ minutes passing without TTL running)
    const past = new Date(Date.now() - 60_000);
    await SeatHoldModel.updateOne({ _id: holdId }, { $set: { expiresAt: past } });
    await SeatInventoryLockModel.updateOne({ holdId }, { $set: { expiresAt: past } });

    // Seat map should immediately treat it as free
    const seatMap = await request(app).get('/api/v1/matches/m1/sections/103/seats');
    expect(seatMap.body.data.takenSeats).toHaveLength(0);

    // Another user can now hold the same seat
    const res2 = await request(app)
      .post('/api/v1/reservations/hold')
      .send({ matchId: 'm1', seats: [{ sectionCode: '103', row: 5, seat: 5 }] });
    expect(res2.status).toBe(201);

    const oldHold = await SeatHoldModel.findById(holdId);
    expect(oldHold?.status).toBe('EXPIRED');
  });
});
