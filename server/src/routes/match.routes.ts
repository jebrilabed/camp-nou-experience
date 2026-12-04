import { Router } from 'express';
import * as matchController from '../controllers/match.controller.js';
import { validateQuery } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { listMatchesQuerySchema } from '../validators/match.validator.js';

const router = Router();

router.get('/', validateQuery(listMatchesQuerySchema), asyncHandler(matchController.listMatches));
router.get('/:id', asyncHandler(matchController.getMatch));
router.get('/:id/sections', asyncHandler(matchController.getMatchSections));
router.get('/:matchId/sections/:sectionId/seats', asyncHandler(matchController.getSectionSeats));

export default router;
