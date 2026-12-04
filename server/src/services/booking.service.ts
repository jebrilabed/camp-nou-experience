import mongoose from 'mongoose';
import {
  BookingModel,
  MatchModel,
  PaymentModel,
  SeatHoldModel,
  SeatInventoryLockModel,
  type BookingDocument,
} from '../models/index.js';
import {
  generateBookingReference,
  generateSecureToken,
  verifyTokenHash,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import type { CreateBookingInput } from '../validators/booking.validator.js';

function toBookingDto(b: BookingDocument, matchSummary?: { code: string; awayTeam: string; competition: string; displayDate: string; stadium: string }) {
  return {
    id: b._id.toString(),
    reference: b.reference,
    matchId: b.matchId.toString(),
    ...(matchSummary ? { match: matchSummary } : {}),
    holdId: b.holdId.toString(),
    seats: b.seats.map((s) => ({
      sectionCode: s.sectionCode,
      sectionName: s.sectionName,
      row: s.row,
      seat: s.seat,
      unitPrice: s.unitPrice,
    })),
    subtotal: b.subtotal,
    serviceFees: b.serviceFees,
    totalAmount: b.totalAmount,
    currency: b.currency,
    bookingStatus: b.bookingStatus,
    paymentStatus: b.paymentStatus,
    customerInfo: b.customerInfo,
    createdAt: b.createdAt,
  };
}

export async function createBooking(params: {
  input: CreateBookingInput;
  userId?: string;
  guestToken?: string;
  idempotencyKey?: string;
}) {
  const { input, userId, guestToken } = params;
  const idempotencyKey = params.idempotencyKey ?? input.idempotencyKey;

  if (!mongoose.isValidObjectId(input.holdId)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid holdId');
  }

  // Idempotency check: if a booking already exists for this idempotencyKey, verify ownership & return it
  if (idempotencyKey) {
    const existing = await BookingModel.findOne({ idempotencyKey });
    if (existing) {
      assertBookingAccess({ booking: existing, userId, guestToken });
      const match = await MatchModel.findById(existing.matchId).lean();
      return {
        booking: toBookingDto(
          existing,
          match
            ? {
                code: match.code,
                awayTeam: match.awayTeam,
                competition: match.competition,
                displayDate: match.displayDate,
                stadium: match.stadium,
              }
            : undefined,
        ),
        payment: {
          provider: 'MOCK' as const,
          isSimulated: true,
          status: existing.paymentStatus,
        },
        idempotentReplay: true,
      };
    }
  }

  const session = await mongoose.startSession();
  try {
    let result: {
      booking: ReturnType<typeof toBookingDto>;
      payment: {
        id: string;
        provider: 'MOCK';
        providerTransactionId: string;
        status: 'SUCCEEDED' | 'FAILED';
        isSimulated: true;
      };
    } | null = null;

    await session.withTransaction(async () => {
      const hold = await SeatHoldModel.findById(input.holdId).session(session);
      if (!hold) {
        throw new AppError(404, 'NOT_FOUND', 'Reservation hold not found');
      }

      // Verify ownership of the hold
      if (hold.userId) {
        if (!userId || hold.userId.toString() !== userId) {
          throw new AppError(403, 'FORBIDDEN', 'You do not own this reservation hold');
        }
      } else if (hold.guestTokenHash) {
        if (!guestToken || !verifyTokenHash(guestToken, hold.guestTokenHash)) {
          throw new AppError(403, 'FORBIDDEN', 'Invalid or missing guest token for this hold');
        }
      } else {
        throw new AppError(403, 'FORBIDDEN', 'Cannot verify hold ownership');
      }

      const now = new Date();
      if (hold.status === 'CONFIRMED') {
        throw new AppError(409, 'INVALID_STATE', 'This reservation hold has already been confirmed');
      }
      if (hold.status === 'RELEASED') {
        throw new AppError(409, 'INVALID_STATE', 'This reservation hold was released');
      }
      if (hold.status === 'EXPIRED' || hold.expiresAt <= now) {
        throw new AppError(410, 'HOLD_EXPIRED', 'Your seat reservation has expired. Please select seats again.');
      }

      const match = await MatchModel.findById(hold.matchId).session(session);
      if (!match) {
        throw new AppError(404, 'NOT_FOUND', 'Match not found');
      }
      if (match.status !== 'SCHEDULED' || match.salesStatus !== 'OPEN') {
        throw new AppError(409, 'INVALID_STATE', 'Ticket sales for this match are not open');
      }

      // Simulated MOCK payment processing (never stores card numbers or CVV)
      const paymentSucceeded = input.paymentMethod.simulateOutcome !== 'FAILED';
      const reference = generateBookingReference();
      const txId = `mock_tx_${generateSecureToken(12)}`;

      const [bookingDoc] = await BookingModel.create(
        [
          {
            reference,
            userId: hold.userId,
            guestTokenHash: hold.guestTokenHash,
            ...(idempotencyKey ? { idempotencyKey } : {}),
            matchId: hold.matchId,
            holdId: hold._id,
            seats: hold.seats,
            subtotal: hold.subtotal,
            serviceFees: hold.serviceFee,
            totalAmount: hold.totalAmount,
            currency: hold.currency,
            bookingStatus: paymentSucceeded ? 'CONFIRMED' : 'CANCELLED',
            paymentStatus: paymentSucceeded ? 'PAID' : 'FAILED',
            customerInfo: input.customerInfo,
          },
        ],
        { session },
      );

      const [paymentDoc] = await PaymentModel.create(
        [
          {
            bookingId: bookingDoc._id,
            provider: 'MOCK',
            providerTransactionId: txId,
            amount: hold.totalAmount,
            currency: hold.currency,
            status: paymentSucceeded ? 'SUCCEEDED' : 'FAILED',
            isSimulated: true,
            metadata: { label: input.paymentMethod.label ?? 'Demo simulation' },
          },
        ],
        { session },
      );

      if (!paymentSucceeded) {
        // Simulated payment failure: release hold & locks
        hold.status = 'RELEASED';
        await hold.save({ session });
        await SeatInventoryLockModel.deleteMany({ holdId: hold._id, state: 'HELD' }).session(session);
        throw new AppError(402, 'INVALID_STATE', 'Simulated mock payment failed');
      }

      // Confirm hold & convert HELD locks to permanent BOOKED locks
      hold.status = 'CONFIRMED';
      await hold.save({ session });

      await SeatInventoryLockModel.updateMany(
        { holdId: hold._id, state: 'HELD' },
        { $set: { state: 'BOOKED', bookingId: bookingDoc._id, expiresAt: null } },
      ).session(session);

      result = {
        booking: toBookingDto(bookingDoc, {
          code: match.code,
          awayTeam: match.awayTeam,
          competition: match.competition,
          displayDate: match.displayDate,
          stadium: match.stadium,
        }),
        payment: {
          id: paymentDoc._id.toString(),
          provider: 'MOCK',
          providerTransactionId: paymentDoc.providerTransactionId,
          status: 'SUCCEEDED',
          isSimulated: true,
        },
      };
    });

    return result!;
  } catch (err) {
    if (err instanceof AppError && err.code === 'HOLD_EXPIRED') {
      // Persist expiration & release locks outside the aborted transaction
      await SeatHoldModel.updateOne(
        { _id: input.holdId, status: 'ACTIVE' },
        { $set: { status: 'EXPIRED' } },
      );
      await SeatInventoryLockModel.deleteMany({ holdId: input.holdId, state: 'HELD' });
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

function assertBookingAccess(params: {
  booking: BookingDocument;
  userId?: string;
  userRole?: string;
  guestToken?: string;
}): void {
  const { booking, userId, userRole, guestToken } = params;
  if (userRole === 'ADMIN') return;

  if (booking.userId) {
    if (!userId || booking.userId.toString() !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this booking');
    }
    return;
  }

  if (booking.guestTokenHash) {
    if (!guestToken || !verifyTokenHash(guestToken, booking.guestTokenHash)) {
      throw new AppError(403, 'FORBIDDEN', 'Valid guest token required to access this booking');
    }
    return;
  }

  throw new AppError(403, 'FORBIDDEN', 'Cannot verify booking ownership');
}

export async function listMyBookings(userId: string, page: number, limit: number) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    BookingModel.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    BookingModel.countDocuments({ userId }),
  ]);

  const matchIds = [...new Set(items.map((b) => b.matchId.toString()))];
  const matches = await MatchModel.find({ _id: { $in: matchIds } }).lean();
  const matchMap = new Map(matches.map((m) => [m._id.toString(), m]));

  return {
    items: items.map((b) => {
      const m = matchMap.get(b.matchId.toString());
      return toBookingDto(
        b,
        m
          ? {
              code: m.code,
              awayTeam: m.awayTeam,
              competition: m.competition,
              displayDate: m.displayDate,
              stadium: m.stadium,
            }
          : undefined,
      );
    }),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getBookingById(params: {
  id: string;
  userId?: string;
  userRole?: string;
  guestToken?: string;
}) {
  if (!mongoose.isValidObjectId(params.id)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid booking ID');
  }
  const booking = await BookingModel.findById(params.id);
  if (!booking) {
    throw new AppError(404, 'NOT_FOUND', 'Booking not found');
  }

  assertBookingAccess({
    booking,
    userId: params.userId,
    userRole: params.userRole,
    guestToken: params.guestToken,
  });

  const match = await MatchModel.findById(booking.matchId).lean();
  return toBookingDto(
    booking,
    match
      ? {
          code: match.code,
          awayTeam: match.awayTeam,
          competition: match.competition,
          displayDate: match.displayDate,
          stadium: match.stadium,
        }
      : undefined,
  );
}

export async function getBookingByReference(params: {
  reference: string;
  userId?: string;
  userRole?: string;
  guestToken?: string;
}) {
  const booking = await BookingModel.findOne({ reference: params.reference.toUpperCase() });
  if (!booking) {
    throw new AppError(404, 'NOT_FOUND', 'Booking not found');
  }

  // Reference alone must NOT expose private booking information
  assertBookingAccess({
    booking,
    userId: params.userId,
    userRole: params.userRole,
    guestToken: params.guestToken,
  });

  const match = await MatchModel.findById(booking.matchId).lean();
  return toBookingDto(
    booking,
    match
      ? {
          code: match.code,
          awayTeam: match.awayTeam,
          competition: match.competition,
          displayDate: match.displayDate,
          stadium: match.stadium,
        }
      : undefined,
  );
}
