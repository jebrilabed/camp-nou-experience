import type { Request, Response } from 'express';
import * as reservationService from '../services/reservation.service.js';
import { sendSuccess } from '../utils/response.js';
import type { CreateHoldInput } from '../validators/reservation.validator.js';

export async function createHold(req: Request, res: Response): Promise<void> {
  const body = req.body as CreateHoldInput;
  const result = await reservationService.createSeatHold({
    matchIdOrCode: body.matchId,
    seats: body.seats,
    userId: req.user?.userId,
  });
  sendSuccess(res, result, 201);
}

export async function releaseHold(req: Request, res: Response): Promise<void> {
  const guestTokenHeader = req.headers['x-guest-token'];
  const guestToken =
    typeof guestTokenHeader === 'string'
      ? guestTokenHeader
      : typeof req.query.guestToken === 'string'
        ? req.query.guestToken
        : undefined;

  const result = await reservationService.releaseSeatHold({
    reservationId: String(req.params.reservationId),
    userId: req.user?.userId,
    userRole: req.user?.role,
    guestToken,
  });
  sendSuccess(res, result, 200);
}
