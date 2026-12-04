import { z } from 'zod';

export const createMatchSchema = z.object({
  code: z.string().trim().min(1).max(40),
  homeTeam: z.string().trim().min(2).max(100).default('FC Barcelona'),
  awayTeam: z.string().trim().min(2).max(100),
  competition: z.string().trim().min(2).max(100),
  matchDate: z.coerce.date(),
  kickoffTime: z.string().trim().min(1).max(20),
  displayDate: z.string().trim().min(1).max(80),
  stadium: z.string().trim().min(2).max(100).default('Spotify Camp Nou'),
  status: z.enum(['SCHEDULED', 'POSTPONED', 'CANCELLED', 'COMPLETED']).default('SCHEDULED'),
  salesStatus: z.enum(['OPEN', 'PAUSED', 'SOLD_OUT', 'CLOSED']).default('OPEN'),
  pricingConfig: z.object({
    priceMultiplier: z.number().positive().default(1),
    serviceFeePerTicket: z.number().min(0).default(4),
    currency: z.literal('EUR').default('EUR'),
    tierOverrides: z.record(z.string(), z.number().min(0)).optional(),
    sectionOverrides: z.record(z.string(), z.number().min(0)).optional(),
  }),
  demand: z.number().min(0).max(1).default(0.5),
  isDemoData: z.boolean().default(true),
});

export const updateMatchSchema = createMatchSchema.partial();

export const updateSalesStatusSchema = z.object({
  salesStatus: z.enum(['OPEN', 'PAUSED', 'SOLD_OUT', 'CLOSED']),
});

export const createSectionSchema = z.object({
  sectionCode: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(120),
  tier: z.object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1),
    occupancyFactor: z.number().min(0).max(1).default(1),
  }),
  category: z.string().trim().min(1).max(60),
  basePrice: z.number().min(0),
  zoneFactor: z.number().positive().default(1),
  centralFactor: z.number().positive().default(1),
  totalRows: z.number().int().min(1).max(200),
  seatsPerRow: z.number().int().min(1).max(200),
  availabilityStatus: z.enum(['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE']).default('AVAILABLE'),
  isIllustrative: z.boolean().default(true),
});

export const updateSectionSchema = createSectionSchema.partial();

export const adminBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  matchId: z.string().trim().optional(),
  bookingStatus: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED']).optional(),
});
