import { proxyActivities, log } from '@temporalio/workflow';
import type { HttpWebhookPayload } from '../../shared/schemas/httpWebhookSchema';
import type * as activities from '../activities/httpActivities';

const { callHttpActivity } = proxyActivities<typeof activities>({
  startToCloseTimeout: '30s',
  retry: {
    maximumAttempts: 3,
    initialInterval: '5s',
    backoffCoefficient: 2,
  },
});

/**
 * HttpWebhookWorkflow
 * Calls an HTTP endpoint at the scheduled time.
 * Retries up to 3 times on failure with exponential backoff.
 */
export async function HttpWebhookWorkflow(payload: HttpWebhookPayload): Promise<void> {
  log.info(`[HttpWebhookWorkflow] Calling ${payload.method} ${payload.url}`);
  const result = await callHttpActivity(payload);
  log.info(`[HttpWebhookWorkflow] Response: ${result.status} ${result.statusText}`);
}
