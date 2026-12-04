import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  BookingModel,
  MatchModel,
  PaymentModel,
  SeatHoldModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
  UserModel,
} from '../src/models/index.js';
import { seedAdmin } from '../src/seeds/seedAdmin.js';
import { seedDemoData } from '../src/seeds/seedData.js';
import { startTestReplSet } from './helpers/mongoTestDb.js';

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await startTestReplSet();
  await mongoose.connect(replSet.getUri());
  await Promise.all([
    UserModel.syncIndexes(),
    MatchModel.syncIndexes(),
    StadiumSectionModel.syncIndexes(),
    SeatHoldModel.syncIndexes(),
    SeatInventoryLockModel.syncIndexes(),
    BookingModel.syncIndexes(),
    PaymentModel.syncIndexes(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    SeatHoldModel.deleteMany({}),
    SeatInventoryLockModel.deleteMany({}),
    BookingModel.deleteMany({}),
    PaymentModel.deleteMany({}),
  ]);
  await seedDemoData({ seedLocks: false });
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

describe('Phase 4: Bookings, MOCK Payments & Admin CRUD', () => {
  it('confirms a guest booking with MOCK payment, enforces idempotency, and protects privacy', async () => {
    const app = createApp();
    const holdRes = await request(app)
      .post('/api/v1/reservations/hold')
      .send({
        matchId: 'm1',
        seats: [{ sectionCode: '103', row: 1, seat: 1 }],
      });
    expect(holdRes.status).toBe(201);
    const { hold, guestToken } = holdRes.body.data;

    const idemKey = 'idem-guest-booking-0001';
    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('x-guest-token', guestToken)
      .set('Idempotency-Key', idemKey)
      .send({
        holdId: hold.id,
        customerInfo: { fullName: 'Guest Fan', email: 'guest@example.com' },
        paymentMethod: { provider: 'MOCK', simulateOutcome: 'SUCCEEDED' },
      });

    expect(bookRes.status).toBe(201);
    const { booking, payment } = bookRes.body.data;
    expect(booking.reference).toMatch(/^FCB-[A-Z0-9]{6}$/);
    expect(booking.bookingStatus).toBe('CONFIRMED');
    expect(booking.paymentStatus).toBe('PAID');
    expect(booking.totalAmount).toBe(514); // 510 + 4 fee
    expect(payment.provider).toBe('MOCK');
    expect(payment.isSimulated).toBe(true);

    // Idempotent replay returns same booking without creating a second one
    const replayRes = await request(app)
      .post('/api/v1/bookings')
      .set('x-guest-token', guestToken)
      .set('Idempotency-Key', idemKey)
      .send({
        holdId: hold.id,
        customerInfo: { fullName: 'Guest Fan', email: 'guest@example.com' },
        paymentMethod: { provider: 'MOCK', simulateOutcome: 'SUCCEEDED' },
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.booking.reference).toBe(booking.reference);
    expect(await BookingModel.countDocuments()).toBe(1);

    // Reference lookup WITHOUT guestToken must be rejected (403)
    const unauthLookup = await request(app).get(`/api/v1/bookings/reference/${booking.reference}`);
    expect(unauthLookup.status).toBe(403);

    // Reference lookup WITH guestToken succeeds
    const authLookup = await request(app)
      .get(`/api/v1/bookings/reference/${booking.reference}`)
      .set('x-guest-token', guestToken);
    expect(authLookup.status).toBe(200);
    expect(authLookup.body.data.booking.customerInfo.email).toBe('guest@example.com');
  });

  it('rejects confirmation of an expired hold with 410 HOLD_EXPIRED', async () => {
    const app = createApp();
    const holdRes = await request(app)
      .post('/api/v1/reservations/hold')
      .send({
        matchId: 'm1',
        seats: [{ sectionCode: '103', row: 3, seat: 3 }],
      });
    const { hold, guestToken } = holdRes.body.data;

    // Force-expire in DB
    await SeatHoldModel.updateOne({ _id: hold.id }, { $set: { expiresAt: new Date(Date.now() - 10_000) } });

    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('x-guest-token', guestToken)
      .send({
        holdId: hold.id,
        customerInfo: { fullName: 'Late Fan', email: 'late@example.com' },
        paymentMethod: { provider: 'MOCK' },
      });
    expect(bookRes.status).toBe(410);
    expect(bookRes.body.error.code).toBe('HOLD_EXPIRED');

    // Lock must be released so someone else can book it
    const locks = await SeatInventoryLockModel.find({ holdId: hold.id });
    expect(locks).toHaveLength(0);
  });

  it('enforces user booking privacy and admin permissions', async () => {
    const app = createApp();
    const u1 = await request(app).post('/api/v1/auth/register').send({
      fullName: 'User One',
      email: 'u1@example.com',
      password: 'Password123!',
    });
    const u2 = await request(app).post('/api/v1/auth/register').send({
      fullName: 'User Two',
      email: 'u2@example.com',
      password: 'Password123!',
    });
    const t1 = u1.body.data.token as string;
    const t2 = u2.body.data.token as string;

    const holdRes = await request(app)
      .post('/api/v1/reservations/hold')
      .set('Authorization', `Bearer ${t1}`)
      .send({ matchId: 'm2', seats: [{ sectionCode: '201', row: 0, seat: 0 }] });

    const bookRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${t1}`)
      .send({
        holdId: holdRes.body.data.hold.id,
        customerInfo: { fullName: 'User One', email: 'u1@example.com' },
        paymentMethod: { provider: 'MOCK' },
      });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.data.booking.id;

    // User 2 cannot read User 1's booking
    const forbiddenRead = await request(app)
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${t2}`);
    expect(forbiddenRead.status).toBe(403);

    // User 1 sees it in /bookings/my
    const myRes = await request(app)
      .get('/api/v1/bookings/my')
      .set('Authorization', `Bearer ${t1}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data).toHaveLength(1);

    // User 1 cannot access admin routes
    const userAdminRes = await request(app)
      .get('/api/v1/admin/bookings')
      .set('Authorization', `Bearer ${t1}`);
    expect(userAdminRes.status).toBe(403);

    // Admin can access all bookings and update sales status
    process.env.ADMIN_NAME = 'Admin';
    process.env.ADMIN_EMAIL = 'admin-p4@example.com';
    process.env.ADMIN_PASSWORD = 'AdminPassword123!';
    await seedAdmin();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin-p4@example.com',
      password: 'AdminPassword123!',
    });
    const adminToken = adminLogin.body.data.token as string;

    const adminBookings = await request(app)
      .get('/api/v1/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBookings.status).toBe(200);
    expect(adminBookings.body.data).toHaveLength(1);

    const patchSales = await request(app)
      .patch('/api/v1/admin/matches/m2/sales-status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ salesStatus: 'PAUSED' });
    expect(patchSales.status).toBe(200);
    expect(patchSales.body.data.match.salesStatus).toBe('PAUSED');
  });
});
