import { z } from 'zod';
import { logMessageSchema } from './schemas/logMessageSchema';
import { httpWebhookSchema } from './schemas/httpWebhookSchema';

// ─── Field definition (drives UI rendering) ─────────────────────────────────

export type FieldType = 'text' | 'url' | 'select' | 'textarea' | 'number';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
  rows?: number;        // for textarea
}

// ─── Registry entry ──────────────────────────────────────────────────────────

export interface JobRegistryEntry {
  workflowType: string;           // Must match the exported function name in workflows/
  label: string;
  description: string;
  schema: z.ZodObject<any>;       // Used for server-side payload validation
  fields: FieldDef[];             // Used by UI to render the dynamic form
}

// ─── The Registry ────────────────────────────────────────────────────────────
// Adding a new job type = add one entry here + one workflow file. Nothing else changes.

export const JOB_REGISTRY: Record<string, JobRegistryEntry> = {
  'log-message': {
    workflowType: 'LogMessageWorkflow',
    label: 'Log Message',
    description: 'Logs a custom message at the scheduled time. Good for testing.',
    schema: logMessageSchema,
    fields: [
      {
        name: 'message',
        label: 'Message',
        type: 'text',
        required: true,
        placeholder: 'Hello from the scheduler!',
      },
      {
        name: 'level',
        label: 'Log Level',
        type: 'select',
        required: true,
        options: ['info', 'warn', 'error'],
      },
    ],
  },

  'http-webhook': {
    workflowType: 'HttpWebhookWorkflow',
    label: 'HTTP Webhook',
    description: 'Calls an HTTP endpoint at the scheduled time.',
    schema: httpWebhookSchema,
    fields: [
      {
        name: 'url',
        label: 'URL',
        type: 'url',
        required: true,
        placeholder: 'https://httpbin.org/anything',
      },
      {
        name: 'method',
        label: 'HTTP Method',
        type: 'select',
        required: true,
        options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      },
      {
        name: 'headers',
        label: 'Headers (JSON)',
        type: 'textarea',
        required: false,
        placeholder: '{"Authorization": "Bearer your-token"}',
        rows: 3,
      },
      {
        name: 'body',
        label: 'Body (JSON)',
        type: 'textarea',
        required: false,
        placeholder: '{"key": "value"}',
        rows: 4,
      },
    ],
  },
};

export type JobTypeKey = keyof typeof JOB_REGISTRY;
