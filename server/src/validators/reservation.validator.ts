import { z } from 'zod';

export const createHoldSchema = z.object({
  matchId: z.string().trim().min(1, 'matchId is required'),
  seats: z
    .array(
      z.object({
        sectionCode: z.string().trim().min(1),
        row: z.number().int().min(0),
        seat: z.number().int().min(0),
      }),
    )
    .min(1, 'At least 1 seat is required'),
});

export type CreateHoldInput = z.infer<typeof createHoldSchema>;
