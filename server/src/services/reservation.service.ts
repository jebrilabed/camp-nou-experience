import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  SeatHoldModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
  type StadiumSectionDocument,
} from '../models/index.js';
import { generateSecureToken, hashToken, verifyTokenHash } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { resolveMatch } from './match.service.js';
import {
  calculateBookingTotals,
  calculateSectionUnitPrice,
  MAX_SEATS_PER_BOOKING,
} from './pricing.service.js';

export interface SeatInput {
  sectionCode: string;
  row: number;
  seat: number;
}

export async function resolveSection(idOrCode: string): Promise<StadiumSectionDocument> {
  const query = mongoose.isValidObjectId(idOrCode) ? { _id: idOrCode } : { sectionCode: idOrCode };
  const section = await StadiumSectionModel.findOne(query);
  if (!section) {
    throw new AppError(404, 'NOT_FOUND', `Stadium section "${idOrCode}" not found`);
  }
  return section;
}

export async function getSectionSeats(matchIdOrCode: string, sectionIdOrCode: string) {
  const [match, section] = await Promise.all([
    resolveMatch(matchIdOrCode),
    resolveSection(sectionIdOrCode),
  ]);

  const now = new Date();
  const activeLocks = await SeatInventoryLockModel.find({
    matchId: match._id,
    sectionCode: section.sectionCode,
    $or: [{ state: 'BOOKED' }, { state: 'HELD', expiresAt: { $gt: now } }],
  })
    .select('row seat state -_id')
    .lean();

  const unitPrice = calculateSectionUnitPrice(match, section);

  return {
    matchId: match._id.toString(),
    matchCode: match.code,
    sectionId: section._id.toString(),
    sectionCode: section.sectionCode,
    sectionName: section.name,
    availabilityStatus: section.availabilityStatus,
    totalRows: section.totalRows,
    seatsPerRow: section.seatsPerRow,
    unitPrice,
    currency: match.pricingConfig.currency,
    takenSeats: activeLocks.map((l) => ({ row: l.row, seat: l.seat, state: l.state })),
  };
}

export async function createSeatHold(params: {
  matchIdOrCode: string;
  seats: SeatInput[];
  userId?: string;
}) {
  if (params.seats.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one seat must be selected');
  }
  if (params.seats.length > MAX_SEATS_PER_BOOKING) {
    throw new AppError(
      400,
      'MAX_SEATS_EXCEEDED',
      `Maximum ${MAX_SEATS_PER_BOOKING} seats allowed per booking`,
    );
  }

  // Deduplicate check
  const seenKeys = new Set<string>();
  for (const s of params.seats) {
    const key = `${s.sectionCode}:${s.row}:${s.seat}`;
    if (seenKeys.has(key)) {
      throw new AppError(400, 'VALIDATION_ERROR', `Duplicate seat in request: ${key}`);
    }
    seenKeys.add(key);
  }

  const match = await resolveMatch(params.matchIdOrCode);
  if (match.status !== 'SCHEDULED') {
    throw new AppError(409, 'INVALID_STATE', `Match is ${match.status} and cannot accept reservations`);
  }
  if (match.salesStatus !== 'OPEN') {
    throw new AppError(409, 'INVALID_STATE', `Ticket sales are currently ${match.salesStatus}`);
  }

  const sectionCodes = [...new Set(params.seats.map((s) => s.sectionCode))];
  const sections = await StadiumSectionModel.find({ sectionCode: { $in: sectionCodes } });
  const sectionMap = new Map(sections.map((s) => [s.sectionCode, s]));

  const heldSeats = params.seats.map((s) => {
    const sec = sectionMap.get(s.sectionCode);
    if (!sec) {
      throw new AppError(404, 'NOT_FOUND', `Section "${s.sectionCode}" not found`);
    }
    if (sec.availabilityStatus !== 'AVAILABLE') {
      throw new AppError(
        409,
        'SEAT_UNAVAILABLE',
        `Section "${sec.sectionCode}" is currently ${sec.availabilityStatus}`,
      );
    }
    if (s.row < 0 || s.row >= sec.totalRows || s.seat < 0 || s.seat >= sec.seatsPerRow) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Seat (${s.row}, ${s.seat}) is out of bounds for section "${sec.sectionCode}"`,
      );
    }
    const unitPrice = calculateSectionUnitPrice(match, sec);
    return {
      sectionId: sec._id,
      sectionCode: sec.sectionCode,
      sectionName: sec.name,
      row: s.row,
      seat: s.seat,
      unitPrice,
    };
  });

  const totals = calculateBookingTotals(
    heldSeats.map((s) => s.unitPrice),
    match.pricingConfig.serviceFeePerTicket,
  );

  const isGuest = !params.userId;
  const rawGuestToken = isGuest ? generateSecureToken() : undefined;
  const guestTokenHash = rawGuestToken ? hashToken(rawGuestToken) : undefined;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.HOLD_DURATION_MINUTES * 60 * 1000);

  const session = await mongoose.startSession();
  try {
    let createdHoldId = '';

    await session.withTransaction(async () => {
      // 1. Safely reclaim any expired HELD locks for these exact seats before inserting new locks.
      const seatFilters = heldSeats.map((s) => ({
        sectionCode: s.sectionCode,
        row: s.row,
        seat: s.seat,
      }));

      const expiredLocks = await SeatInventoryLockModel.find({
        matchId: match._id,
        state: 'HELD',
        expiresAt: { $lte: now },
        $or: seatFilters,
      }).session(session);

      if (expiredLocks.length > 0) {
        const expiredHoldIds = expiredLocks
          .map((l) => l.holdId)
          .filter((id): id is mongoose.Types.ObjectId => Boolean(id));

        await SeatInventoryLockModel.deleteMany({
          _id: { $in: expiredLocks.map((l) => l._id) },
        }).session(session);

        if (expiredHoldIds.length > 0) {
          await SeatHoldModel.updateMany(
            { _id: { $in: expiredHoldIds }, status: 'ACTIVE' },
            { $set: { status: 'EXPIRED' } },
          ).session(session);
        }
      }

      // 2. Create the SeatHold document.
      const [holdDoc] = await SeatHoldModel.create(
        [
          {
            matchId: match._id,
            userId: params.userId ? new mongoose.Types.ObjectId(params.userId) : undefined,
            guestTokenHash,
            seats: heldSeats,
            subtotal: totals.subtotal,
            serviceFee: totals.serviceFee,
            totalAmount: totals.totalAmount,
            currency: match.pricingConfig.currency,
            status: 'ACTIVE',
            expiresAt,
          },
        ],
        { session },
      );

      createdHoldId = holdDoc._id.toString();

      // 3. Atomically insert SeatInventoryLock docs for all seats; unique index rejects conflicts.
      await SeatInventoryLockModel.insertMany(
        heldSeats.map((s) => ({
          matchId: match._id,
          sectionCode: s.sectionCode,
          row: s.row,
          seat: s.seat,
          state: 'HELD' as const,
          holdId: holdDoc._id,
          expiresAt,
        })),
        { session, ordered: true },
      );
    });

    return {
      hold: {
        id: createdHoldId,
        matchId: match._id.toString(),
        matchCode: match.code,
        seats: heldSeats.map((s) => ({
          sectionCode: s.sectionCode,
          sectionName: s.sectionName,
          row: s.row,
          seat: s.seat,
          unitPrice: s.unitPrice,
        })),
        subtotal: totals.subtotal,
        serviceFee: totals.serviceFee,
        totalAmount: totals.totalAmount,
        currency: match.pricingConfig.currency,
        status: 'ACTIVE' as const,
        expiresAt,
      },
      ...(rawGuestToken ? { guestToken: rawGuestToken } : {}),
    };
  } catch (err) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      throw new AppError(
        409,
        'SEAT_UNAVAILABLE',
        'One or more selected seats are already reserved or booked',
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function releaseSeatHold(params: {
  reservationId: string;
  userId?: string;
  userRole?: string;
  guestToken?: string;
}): Promise<{ released: boolean }> {
  if (!mongoose.isValidObjectId(params.reservationId)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid reservation ID');
  }

  const hold = await SeatHoldModel.findById(params.reservationId);
  if (!hold) {
    throw new AppError(404, 'NOT_FOUND', 'Reservation hold not found');
  }

  // Ownership check: userId match, ADMIN override, or verified guestTokenHash
  const isAdmin = params.userRole === 'ADMIN';
  if (!isAdmin) {
    if (hold.userId) {
      if (!params.userId || hold.userId.toString() !== params.userId) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to release this hold');
      }
    } else if (hold.guestTokenHash) {
      if (!params.guestToken || !verifyTokenHash(params.guestToken, hold.guestTokenHash)) {
        throw new AppError(403, 'FORBIDDEN', 'Invalid or missing guest token for this hold');
      }
    } else {
      throw new AppError(403, 'FORBIDDEN', 'Cannot verify hold ownership');
    }
  }

  if (hold.status === 'CONFIRMED') {
    throw new AppError(409, 'INVALID_STATE', 'Confirmed reservation cannot be released');
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (hold.status === 'ACTIVE') {
        hold.status = 'RELEASED';
        await hold.save({ session });
      }
      await SeatInventoryLockModel.deleteMany({
        holdId: hold._id,
        state: 'HELD',
      }).session(session);
    });
  } finally {
    await session.endSession();
  }

  return { released: true };
}
