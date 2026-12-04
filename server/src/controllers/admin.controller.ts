import type { Request, Response } from 'express';
import * as adminService from '../services/admin.service.js';
import * as matchService from '../services/match.service.js';
import { sendSuccess } from '../utils/response.js';

export async function listMatches(req: Request, res: Response): Promise<void> {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 50);
  const result = await matchService.listMatches({ page, limit });
  sendSuccess(res, result.items, 200, result.meta);
}

export async function createMatch(req: Request, res: Response): Promise<void> {
  const match = await adminService.createMatch(req.body as Record<string, unknown>);
  sendSuccess(res, { match }, 201);
}

export async function updateMatch(req: Request, res: Response): Promise<void> {
  const match = await adminService.updateMatch(String(req.params.id), req.body as Record<string, unknown>);
  sendSuccess(res, { match }, 200);
}

export async function deleteMatch(req: Request, res: Response): Promise<void> {
  const result = await adminService.deleteMatch(String(req.params.id));
  sendSuccess(res, result, 200);
}

export async function updateSalesStatus(req: Request, res: Response): Promise<void> {
  const { salesStatus } = req.body as { salesStatus: 'OPEN' | 'PAUSED' | 'SOLD_OUT' | 'CLOSED' };
  const match = await adminService.updateMatchSalesStatus(String(req.params.id), salesStatus);
  sendSuccess(res, { match }, 200);
}

export async function listSections(_req: Request, res: Response): Promise<void> {
  const sections = await adminService.listSections();
  sendSuccess(res, { sections }, 200);
}

export async function createSection(req: Request, res: Response): Promise<void> {
  const section = await adminService.createSection(req.body as Record<string, unknown>);
  sendSuccess(res, { section }, 201);
}

export async function updateSection(req: Request, res: Response): Promise<void> {
  const section = await adminService.updateSection(String(req.params.id), req.body as Record<string, unknown>);
  sendSuccess(res, { section }, 200);
}

export async function deleteSection(req: Request, res: Response): Promise<void> {
  const result = await adminService.deleteSection(String(req.params.id));
  sendSuccess(res, result, 200);
}

export async function listBookings(req: Request, res: Response): Promise<void> {
  const q = ((req as Request & { validatedQuery?: Record<string, unknown> }).validatedQuery ?? {
    page: 1,
    limit: 20,
  }) as { page: number; limit: number; matchId?: string; bookingStatus?: string };
  const result = await adminService.listAllBookings(q);
  sendSuccess(res, result.items, 200, result.meta);
}
