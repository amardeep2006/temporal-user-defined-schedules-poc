import { log } from '@temporalio/workflow';
import type { LogMessagePayload } from '../../shared/schemas/logMessageSchema';

/**
 * LogMessageWorkflow
 * Logs a user-defined message at the scheduled time.
 * Visible in: worker terminal, Temporal UI workflow history.
 */
export async function LogMessageWorkflow(payload: LogMessagePayload): Promise<void> {
  log[payload.level](`[LogMessageWorkflow] ${payload.message}`);
}
