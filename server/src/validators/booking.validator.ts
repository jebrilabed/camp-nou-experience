import { z } from 'zod';

export const createBookingSchema = z.object({
  holdId: z.string().trim().min(1, 'holdId is required'),
  customerInfo: z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
  }),
  paymentMethod: z
    .object({
      provider: z.literal('MOCK'),
      label: z.string().trim().max(60).optional(),
      simulateOutcome: z.enum(['SUCCEEDED', 'FAILED']).default('SUCCEEDED'),
    })
    .default({ provider: 'MOCK', simulateOutcome: 'SUCCEEDED' }),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const listMyBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListMyBookingsQuery = z.infer<typeof listMyBookingsQuerySchema>;
