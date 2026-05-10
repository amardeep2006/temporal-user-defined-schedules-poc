import { z } from 'zod';

export const logMessageSchema = z.object({
  message: z.string().min(1, 'Message is required').max(500, 'Max 500 characters'),
  level: z.enum(['info', 'warn', 'error']),
});

export type LogMessagePayload = z.infer<typeof logMessageSchema>;
