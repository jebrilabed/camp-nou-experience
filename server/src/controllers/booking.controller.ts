import type { Request, Response } from 'express';
import * as bookingService from '../services/booking.service.js';
import { AppError } from '../utils/errors.js';
import { sendSuccess } from '../utils/response.js';
import type { CreateBookingInput, ListMyBookingsQuery } from '../validators/booking.validator.js';

function extractGuestToken(req: Request): string | undefined {
  const h = req.headers['x-guest-token'];
  if (typeof h === 'string' && h.trim().length > 0) return h.trim();
  if (typeof req.query.guestToken === 'string' && req.query.guestToken.trim().length > 0) {
    return req.query.guestToken.trim();
  }
  return undefined;
}

export async function createBooking(req: Request, res: Response): Promise<void> {
  const idemHeader = req.headers['idempotency-key'];
  const idempotencyKey = typeof idemHeader === 'string' && idemHeader.trim().length >= 8 ? idemHeader.trim() : undefined;

  const result = await bookingService.createBooking({
    input: req.body as CreateBookingInput,
    userId: req.user?.userId,
    guestToken: extractGuestToken(req),
    idempotencyKey,
  });

  sendSuccess(res, result, result && 'idempotentReplay' in result && result.idempotentReplay ? 200 : 201);
}

export async function listMyBookings(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const query = ((req as Request & { validatedQuery?: ListMyBookingsQuery }).validatedQuery ?? {
    page: 1,
    limit: 20,
  }) as ListMyBookingsQuery;
  const result = await bookingService.listMyBookings(req.user.userId, query.page, query.limit);
  sendSuccess(res, result.items, 200, result.meta);
}

export async function getBookingById(req: Request, res: Response): Promise<void> {
  const booking = await bookingService.getBookingById({
    id: String(req.params.id),
    userId: req.user?.userId,
    userRole: req.user?.role,
    guestToken: extractGuestToken(req),
  });
  sendSuccess(res, { booking }, 200);
}

export async function getBookingByReference(req: Request, res: Response): Promise<void> {
  const booking = await bookingService.getBookingByReference({
    reference: String(req.params.reference),
    userId: req.user?.userId,
    userRole: req.user?.role,
    guestToken: extractGuestToken(req),
  });
  sendSuccess(res, { booking }, 200);
}
