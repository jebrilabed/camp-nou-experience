import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  BookingModel,
  MatchModel,
  PaymentModel,
  SeatHoldModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
} from '../src/models/index.js';
import { seedDemoData } from '../src/seeds/seedData.js';
import { startTestReplSet } from './helpers/mongoTestDb.js';

let replSet: MongoMemoryReplSet;
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  replSet = await startTestReplSet();
  await mongoose.connect(replSet.getUri());
  await Promise.all([
    MatchModel.syncIndexes(),
    StadiumSectionModel.syncIndexes(),
    SeatHoldModel.syncIndexes(),
    SeatInventoryLockModel.syncIndexes(),
    BookingModel.syncIndexes(),
    PaymentModel.syncIndexes(),
  ]);

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
});

beforeEach(async () => {
  await Promise.all([
    SeatHoldModel.deleteMany({}),
    SeatInventoryLockModel.deleteMany({}),
    BookingModel.deleteMany({}),
    PaymentModel.deleteMany({}),
  ]);
  await seedDemoData({ seedLocks: true });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await mongoose.disconnect();
  await replSet.stop();
});

describe('Phase 6: Live HTTP End-to-End & 5-Way Concurrency', () => {
  it('completes the full frontend HTTP booking journey against seeded demo data', async () => {
    // 1. Fetch matches
    const matchesRes = await fetch(`${baseUrl}/matches`);
    expect(matchesRes.status).toBe(200);
    const matchesBody = (await matchesRes.json()) as { success: boolean; data: Array<{ code: string }> };
    expect(matchesBody.data).toHaveLength(5);

    // 2. Fetch sections for m5 (Sevilla FC - high availability)
    const secRes = await fetch(`${baseUrl}/matches/m5/sections`);
    expect(secRes.status).toBe(200);
    const secBody = (await secRes.json()) as {
      data: { sections: Array<{ sectionCode: string; stats: { free: number; price: number } }> };
    };
    expect(secBody.data.sections).toHaveLength(36);

    // 3. Fetch seat map for section 203 and pick 2 free seats
    const seatsRes = await fetch(`${baseUrl}/matches/m5/sections/203/seats`);
    expect(seatsRes.status).toBe(200);
    const seatsBody = (await seatsRes.json()) as {
      data: {
        totalRows: number;
        seatsPerRow: number;
        unitPrice: number;
        takenSeats: Array<{ row: number; seat: number }>;
      };
    };
    const taken = new Set(seatsBody.data.takenSeats.map((s) => `${s.row}:${s.seat}`));
    const free: Array<{ sectionCode: string; row: number; seat: number }> = [];
    for (let r = 0; r < seatsBody.data.totalRows && free.length < 2; r++) {
      for (let s = 0; s < seatsBody.data.seatsPerRow && free.length < 2; s++) {
        if (!taken.has(`${r}:${s}`)) free.push({ sectionCode: '203', row: r, seat: s });
      }
    }
    expect(free).toHaveLength(2);

    // 4. Create hold
    const holdRes = await fetch(`${baseUrl}/reservations/hold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: 'm5', seats: free }),
    });
    expect(holdRes.status).toBe(201);
    const holdBody = (await holdRes.json()) as {
      data: { hold: { id: string; totalAmount: number }; guestToken: string };
    };
    expect(holdBody.data.hold.totalAmount).toBe(seatsBody.data.unitPrice * 2 + 8);

    // 5. Confirm booking with simulated MOCK payment
    const bookRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-guest-token': holdBody.data.guestToken,
        'Idempotency-Key': 'e2e-live-idem-0001',
      },
      body: JSON.stringify({
        holdId: holdBody.data.hold.id,
        customerInfo: { fullName: 'E2E Fan', email: 'e2e@example.com' },
        paymentMethod: { provider: 'MOCK', simulateOutcome: 'SUCCEEDED' },
      }),
    });
    expect(bookRes.status).toBe(201);
    const bookBody = (await bookRes.json()) as {
      data: { booking: { reference: string; bookingStatus: string }; payment: { isSimulated: boolean } };
    };
    expect(bookBody.data.booking.reference).toMatch(/^FCB-[A-Z0-9]{6}$/);
    expect(bookBody.data.booking.bookingStatus).toBe('CONFIRMED');
    expect(bookBody.data.payment.isSimulated).toBe(true);
  });

  it('allows only 1 winner when 5 concurrent HTTP clients race for the exact same seat', async () => {
    const seatsRes = await fetch(`${baseUrl}/matches/m5/sections/203/seats`);
    const seatsBody = (await seatsRes.json()) as {
      data: { totalRows: number; seatsPerRow: number; takenSeats: Array<{ row: number; seat: number }> };
    };
    const taken = new Set(seatsBody.data.takenSeats.map((s) => `${s.row}:${s.seat}`));
    let target: { sectionCode: string; row: number; seat: number } | null = null;
    for (let r = 0; r < seatsBody.data.totalRows && !target; r++) {
      for (let s = 0; s < seatsBody.data.seatsPerRow && !target; s++) {
        if (!taken.has(`${r}:${s}`)) target = { sectionCode: '203', row: r, seat: s };
      }
    }
    expect(target).not.toBeNull();

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        fetch(`${baseUrl}/reservations/hold`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matchId: 'm5', seats: [target!] }),
        }),
      ),
    );

    const statuses = attempts.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });
});
