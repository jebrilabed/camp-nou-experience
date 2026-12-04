import type { Request, Response } from 'express';
import * as matchService from '../services/match.service.js';
import * as reservationService from '../services/reservation.service.js';
import { sendSuccess } from '../utils/response.js';
import type { ListMatchesQuery } from '../validators/match.validator.js';

export async function listMatches(req: Request, res: Response): Promise<void> {
  const query = ((req as Request & { validatedQuery?: ListMatchesQuery }).validatedQuery ?? {
    page: 1,
    limit: 20,
  }) as ListMatchesQuery;
  const result = await matchService.listMatches(query);
  sendSuccess(res, result.items, 200, result.meta);
}

export async function getMatch(req: Request, res: Response): Promise<void> {
  const match = await matchService.getMatchById(String(req.params.id));
  sendSuccess(res, { match }, 200);
}

export async function getMatchSections(req: Request, res: Response): Promise<void> {
  const sections = await matchService.getMatchSectionsWithStats(String(req.params.id));
  sendSuccess(res, { sections }, 200);
}

export async function getSectionSeats(req: Request, res: Response): Promise<void> {
  const data = await reservationService.getSectionSeats(
    String(req.params.matchId),
    String(req.params.sectionId),
  );
  sendSuccess(res, data, 200);
}
