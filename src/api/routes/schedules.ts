import { Router } from 'express';
import { z } from 'zod';
import { JOB_REGISTRY } from '../../shared/jobRegistry';
import { createScheduleSchema } from '../../shared/scheduleSchemas';
import * as temporalClient from '../temporal/scheduleClient';

export const schedulesRouter = Router();

// GET /api/registry -> Return job registry (for UI dropdowns and form fields)
schedulesRouter.get('/registry', (req, res) => {
  // We only send the config parts to the UI, no functions or un-serializable Zod schemas
  const uiRegistry: Record<string, any> = {};
  for (const [key, entry] of Object.entries(JOB_REGISTRY)) {
    uiRegistry[key] = {
      label: entry.label,
      description: entry.description,
      fields: entry.fields,
    };
  }
  res.json(uiRegistry);
});

// POST /api/schedules -> Create a new schedule
schedulesRouter.post('/schedules', async (req, res) => {
  try {
    // 1. Validate the outer structure (jobName, jobType, spec)
    const parsedOuter = createScheduleSchema.safeParse(req.body);
    if (!parsedOuter.success) {
      return res.status(400).json({
        error: 'Invalid schedule request',
        details: parsedOuter.error.flatten(),
      });
    }

    const input = parsedOuter.data;

    // 2. Look up the job type in registry and validate the payload specifically for it
    const entry = JOB_REGISTRY[input.jobType];
    const parsedPayload = entry.schema.safeParse(input.payload);
    
    if (!parsedPayload.success) {
      return res.status(400).json({
        error: `Invalid payload for job type: ${input.jobType}`,
        details: parsedPayload.error.flatten(),
      });
    }

    // Update input with the cleanly validated/cast payload
    input.payload = parsedPayload.data;

    // 3. Create the schedule in Temporal
    const scheduleId = await temporalClient.createSchedule(input);
    res.status(201).json({ scheduleId });
  } catch (err: any) {
    console.error('Failed to create schedule:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/schedules -> List schedules
schedulesRouter.get('/schedules', async (req, res) => {
  try {
    const schedules = await temporalClient.listSchedules();
    res.json(schedules);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/schedules/:id -> Describe schedule
schedulesRouter.get('/schedules/:id', async (req, res) => {
  try {
    const details = await temporalClient.describeSchedule(req.params.id);
    res.json(details);
  } catch (err: any) {
    if (err.name === 'NotFoundError') {
      return res.status(404).json({ error: 'Schedule not found' });
    }
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/schedules/:id
schedulesRouter.delete('/schedules/:id', async (req, res) => {
  try {
    await temporalClient.deleteSchedule(req.params.id);
    res.status(204).end();
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/schedules/:id/pause
schedulesRouter.post('/schedules/:id/pause', async (req, res) => {
  try {
    await temporalClient.pauseSchedule(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/schedules/:id/resume
schedulesRouter.post('/schedules/:id/resume', async (req, res) => {
  try {
    await temporalClient.resumeSchedule(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/schedules/:id/trigger
schedulesRouter.post('/schedules/:id/trigger', async (req, res) => {
  try {
    await temporalClient.triggerSchedule(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
