import 'dotenv/config';
import { Worker, NativeConnection } from '@temporalio/worker';
import * as activities from './activities/httpActivities';
import path from 'path';

const TEMPORAL_ADDRESS   = process.env.TEMPORAL_ADDRESS   ?? 'localhost:7233';
const TEMPORAL_NAMESPACE = process.env.TEMPORAL_NAMESPACE ?? 'default';
const TASK_QUEUE         = process.env.TASK_QUEUE         ?? 'job-queue';

async function main() {
  console.log(`[Worker] Connecting to Temporal at ${TEMPORAL_ADDRESS} (namespace: ${TEMPORAL_NAMESPACE})`);

  const connection = await NativeConnection.connect({
    address: TEMPORAL_ADDRESS,
  });

  const worker = await Worker.create({
    connection,
    namespace: TEMPORAL_NAMESPACE,
    taskQueue: TASK_QUEUE,
    // All workflows exported from src/worker/workflows/index.ts are auto-registered
    workflowsPath: path.resolve(__dirname, './workflows'),
    activities,
  });

  console.log(`[Worker] Listening on task queue: "${TASK_QUEUE}"`);
  await worker.run();
}

main().catch((err) => {
  console.error('[Worker] Fatal error:', err);
  process.exit(1);
});
