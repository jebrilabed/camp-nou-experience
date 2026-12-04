import { z } from 'zod';

export const listMatchesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  salesStatus: z.enum(['OPEN', 'PAUSED', 'SOLD_OUT', 'CLOSED']).optional(),
});

export type ListMatchesQuery = z.infer<typeof listMatchesQuerySchema>;
