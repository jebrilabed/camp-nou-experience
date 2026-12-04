import { Router } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  adminBookingsQuerySchema,
  createMatchSchema,
  createSectionSchema,
  updateMatchSchema,
  updateSalesStatusSchema,
  updateSectionSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/matches', asyncHandler(adminController.listMatches));
router.post('/matches', validateBody(createMatchSchema), asyncHandler(adminController.createMatch));
router.patch('/matches/:id', validateBody(updateMatchSchema), asyncHandler(adminController.updateMatch));
router.delete('/matches/:id', asyncHandler(adminController.deleteMatch));
router.patch('/matches/:id/sales-status', validateBody(updateSalesStatusSchema), asyncHandler(adminController.updateSalesStatus));

router.get('/sections', asyncHandler(adminController.listSections));
router.post('/sections', validateBody(createSectionSchema), asyncHandler(adminController.createSection));
router.patch('/sections/:id', validateBody(updateSectionSchema), asyncHandler(adminController.updateSection));
router.delete('/sections/:id', asyncHandler(adminController.deleteSection));

router.get('/bookings', validateQuery(adminBookingsQuerySchema), asyncHandler(adminController.listBookings));

export default router;
