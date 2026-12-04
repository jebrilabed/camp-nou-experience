import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createBookingSchema, listMyBookingsQuerySchema } from '../validators/booking.validator.js';

const router = Router();

router.post('/', optionalAuth, validateBody(createBookingSchema), asyncHandler(bookingController.createBooking));
router.get('/my', requireAuth, validateQuery(listMyBookingsQuerySchema), asyncHandler(bookingController.listMyBookings));
router.get('/reference/:reference', optionalAuth, asyncHandler(bookingController.getBookingByReference));
router.get('/:id', optionalAuth, asyncHandler(bookingController.getBookingById));

export default router;
