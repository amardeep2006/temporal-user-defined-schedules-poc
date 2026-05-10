import fetch from 'node-fetch';
import type { HttpWebhookPayload } from '../../shared/schemas/httpWebhookSchema';

export interface HttpActivityResult {
  status: number;
  statusText: string;
  body: string;
}

/**
 * callHttpActivity
 * Performs the actual HTTP request. Lives in an activity (not workflow) so it
 * can do real I/O, has its own retry/timeout config, and its result is logged
 * in the Temporal UI activity timeline.
 */
export async function callHttpActivity(payload: HttpWebhookPayload): Promise<HttpActivityResult> {
  const headers: Record<string, string> = payload.headers
    ? JSON.parse(payload.headers)
    : {};

  const body = payload.body && ['POST', 'PUT', 'PATCH'].includes(payload.method)
    ? payload.body
    : undefined;

  if (body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(payload.url, {
    method: payload.method,
    headers,
    body,
  });

  const responseBody = await response.text();

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status} ${response.statusText} from ${payload.url}: ${responseBody.slice(0, 200)}`
    );
  }

  return {
    status: response.status,
    statusText: response.statusText,
    body: responseBody.slice(0, 1000), // truncate for log readability
  };
}
