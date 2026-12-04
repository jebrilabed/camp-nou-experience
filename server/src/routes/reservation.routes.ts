import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import * as reservationController from '../controllers/reservation.controller.js';
import { optionalAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createHoldSchema } from '../validators/reservation.validator.js';

const router = Router();

const holdLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many reservation requests, please try again shortly.' },
  },
});

router.post('/hold', holdLimiter, optionalAuth, validateBody(createHoldSchema), asyncHandler(reservationController.createHold));
router.delete('/:reservationId', optionalAuth, asyncHandler(reservationController.releaseHold));

export default router;
