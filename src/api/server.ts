import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { schedulesRouter } from './routes/schedules';
import { getTemporalClient } from './temporal/scheduleClient';

const app = express();
const PORT = process.env.API_PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static UI files
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api', schedulesRouter);

// Start server
async function start() {
  try {
    // Eagerly connect to Temporal to fail fast if it's down
    console.log('[API] Connecting to Temporal...');
    await getTemporalClient();
    console.log('[API] Connected to Temporal.');

    app.listen(PORT, () => {
      console.log(`[API] Server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[API] Failed to start:', err);
    process.exit(1);
  }
}

start();
