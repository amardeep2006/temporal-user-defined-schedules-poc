import { Client, Connection, ScheduleOverlapPolicy } from '@temporalio/client';
import type { CreateScheduleInput } from '../../shared/scheduleSchemas';
import { JOB_REGISTRY } from '../../shared/jobRegistry';

const TEMPORAL_ADDRESS   = process.env.TEMPORAL_ADDRESS   ?? 'localhost:7233';
const TEMPORAL_NAMESPACE = process.env.TEMPORAL_NAMESPACE ?? 'default';
const TASK_QUEUE         = process.env.TASK_QUEUE         ?? 'job-queue';

let _client: Client | null = null;

export async function getTemporalClient(): Promise<Client> {
  if (_client) return _client;
  const connection = await Connection.connect({ address: TEMPORAL_ADDRESS });
  _client = new Client({ connection, namespace: TEMPORAL_NAMESPACE });
  return _client;
}

// ─── Build a Temporal ScheduleSpec from our validated input ──────────────────

function buildScheduleSpec(spec: CreateScheduleInput['spec']) {
  if (spec.type === 'one-time') {
    const dt = new Date(spec.runAt);
    const months = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"] as const;
    
    return {
      calendars: [{
        year: dt.getUTCFullYear(),
        month: months[dt.getUTCMonth()],
        dayOfMonth: dt.getUTCDate(),
        hour: dt.getUTCHours(),
        minute: dt.getUTCMinutes(),
        second: 0,
      }],
    };
  }

  if (spec.type === 'cron') {
    return { cronExpressions: [spec.expression] };
  }

  // interval
  const msPerUnit: Record<string, number> = {
    minutes: 60_000,
    hours:   3_600_000,
    days:    86_400_000,
  };
  return {
    intervals: [{ every: spec.value * msPerUnit[spec.unit] }],
  };
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function createSchedule(input: CreateScheduleInput): Promise<string> {
  const client = await getTemporalClient();
  const entry = JOB_REGISTRY[input.jobType];
  const scheduleId = `${input.jobType}-${input.jobName}-${Date.now()}`;

  await client.schedule.create({
    scheduleId,
    spec: buildScheduleSpec(input.spec),
    action: {
      type: 'startWorkflow',
      workflowType: entry.workflowType,
      args: [input.payload],
      taskQueue: TASK_QUEUE,
      workflowId: `${scheduleId}-{{scheduleActionTimestamp}}`,
    },
    // For one-time: run exactly once then stop
    state: {
      remainingActions: input.spec.type === 'one-time' ? 1 : undefined,
      note: `Created by scheduler UI — type: ${input.jobType}`,
    },
    policies: {
      overlap: ScheduleOverlapPolicy.SKIP,   // never overlap concurrent runs
      catchupWindow: '1m',
    },
  });

  return scheduleId;
}

export async function listSchedules() {
  const client = await getTemporalClient();
  const schedules = [];
  for await (const s of client.schedule.list()) {
    schedules.push({
      scheduleId: s.scheduleId,
      info: s.memo,
    });
  }
  return schedules;
}

export async function describeSchedule(scheduleId: string) {
  const client = await getTemporalClient();
  const handle = client.schedule.getHandle(scheduleId);
  return handle.describe();
}

export async function deleteSchedule(scheduleId: string) {
  const client = await getTemporalClient();
  await client.schedule.getHandle(scheduleId).delete();
}

export async function pauseSchedule(scheduleId: string) {
  const client = await getTemporalClient();
  await client.schedule.getHandle(scheduleId).pause('Paused via UI');
}

export async function resumeSchedule(scheduleId: string) {
  const client = await getTemporalClient();
  await client.schedule.getHandle(scheduleId).unpause('Resumed via UI');
}

export async function triggerSchedule(scheduleId: string) {
  const client = await getTemporalClient();
  await client.schedule.getHandle(scheduleId).trigger(ScheduleOverlapPolicy.ALLOW_ALL);
}
