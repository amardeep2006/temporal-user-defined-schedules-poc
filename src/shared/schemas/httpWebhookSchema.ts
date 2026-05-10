import { z } from 'zod';

const jsonStringSchema = z.string().optional().refine(
  (v) => {
    if (!v || v.trim() === '') return true;
    try { JSON.parse(v); return true; } catch { return false; }
  },
  { message: 'Must be valid JSON' }
);

export const httpWebhookSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']),
  headers: jsonStringSchema,
  body: jsonStringSchema,
});

export type HttpWebhookPayload = z.infer<typeof httpWebhookSchema>;
