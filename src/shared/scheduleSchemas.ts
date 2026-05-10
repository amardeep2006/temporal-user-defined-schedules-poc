import { z } from 'zod';
import { JOB_REGISTRY } from './jobRegistry';

// ─── Schedule spec variants ──────────────────────────────────────────────────

export const oneTimeSpecSchema = z.object({
  type: z.literal('one-time'),
  runAt: z
    .string()
    .min(1, 'Run date/time is required')
    .refine((v) => !isNaN(Date.parse(v)), 'Must be a valid date/time')
    .refine((v) => new Date(v) > new Date(), 'Must be a future date/time'),
});

export const cronSpecSchema = z.object({
  type: z.literal('cron'),
  expression: z
    .string()
    .min(1, 'Cron expression is required')
    .regex(
      /^(\*|([0-5]?\d)) (\*|([01]?\d|2[0-3])) (\*|([12]?\d|3[01])) (\*|(0?[1-9]|1[0-2])) (\*|[0-7])$/,
      'Must be a valid 5-part cron expression (min hour day month weekday)'
    ),
  timezone: z.string().default('UTC'),
});

export const intervalSpecSchema = z.object({
  type: z.literal('interval'),
  value: z.number().int().positive('Must be a positive number'),
  unit: z.enum(['minutes', 'hours', 'days']),
});

export const scheduleSpecSchema = z.discriminatedUnion('type', [
  oneTimeSpecSchema,
  cronSpecSchema,
  intervalSpecSchema,
]);

// ─── Full create-schedule request schema ─────────────────────────────────────

export const createScheduleSchema = z.object({
  jobName: z
    .string()
    .min(1, 'Job name is required')
    .max(100)
    .regex(/^[a-zA-Z0-9- _]+$/, 'Letters, numbers, spaces, underscores, and hyphens only'),
  jobType: z.string().refine((k) => k in JOB_REGISTRY, 'Unknown job type'),
  spec: scheduleSpecSchema,
  payload: z.record(z.unknown()),
});

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type ScheduleSpec = z.infer<typeof scheduleSpecSchema>;
