# Temporal User-Defined Schedules (POC)

A Proof of Concept (POC) demonstrating how to implement a user-defined job scheduling system using **TypeScript**, **Express**, and the native **Temporal Schedules API**.

This project provides a UI where users can dynamically configure and schedule tasks (like firing Webhooks or logging messages) to run exactly once, on a repeating cron schedule, or at a fixed interval.

---

## 🏗 Architecture

This POC implements a **Hybrid/Registry** design pattern, ensuring that the frontend UI, the backend validation, and the Temporal workflow execution are all strictly typed and driven by a single source of truth.

```mermaid
graph TD
    UI["Web UI\n(Vanilla JS + HTML)"]
    API["Express API\n(REST)"]
    Temporal["Temporal Server\n(Schedule Engine)"]
    Worker["Temporal Worker\n(Executes Jobs)"]
    Registry["Job Registry\n(Single Source of Truth)"]

    UI -->|1. GET /api/registry| Registry
    UI -->|2. POST /api/schedules| API
    API -->|3. Validates via Zod| Registry
    API -->|4. client.schedule.create()| Temporal
    Temporal -.->|5. Timer fires| Worker
    Worker -->|6. Executes Workflow| Registry
```

### Key Components

1. **Job Registry (`src/shared/jobRegistry.ts`)**: The core of the system. It defines what job types exist, what their Zod validation schemas are, and how the UI should dynamically render their forms. Adding a new job type means adding one entry to this registry and creating one workflow file.
2. **API (`src/api`)**: An Express server that serves the UI, exposes REST routes, and interacts with the Temporal Client to create/pause/trigger schedules. It performs a 2-phase validation (outer envelope + job-specific payload) using the shared Zod schemas.
3. **Worker (`src/worker`)**: A standalone Temporal worker that connects to the Temporal cluster and executes the actual workflow code when a schedule fires. 
4. **Temporal Cluster (`compose/`)**: The backend orchestrator (PostgreSQL, Elasticsearch, and Temporal Server) running locally via Docker Compose.

---

## 🚀 Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) or Docker Engine + Docker Compose
- [Node.js](https://nodejs.org/) (v20+ recommended)
- `npm` (v10+)

### 1. Start the Temporal Infrastructure

First, bring up the Temporal backend. This spins up PostgreSQL, Elasticsearch, and the Temporal Server/UI.

```bash
cd compose
docker compose up -d
```
*(Note: It may take ~30 seconds for the database to initialize on the first run. The Temporal UI will be available at `http://localhost:8080`)*

### 2. Install Dependencies

In the root of the project, install the Node dependencies:

```bash
npm install
```

### 3. Run the App Locally (Development Mode)

You can run both the Express API and the Temporal Worker concurrently in a single terminal:

```bash
npm run dev
```

You should see output indicating that both the `[API]` and `[WORKER]` have connected to Temporal.

### 4. Use the Application

1. Open your browser to **http://localhost:3000**.
2. **Create a Schedule**:
   - Give the job a name (e.g., `my-test-webhook`).
   - Select a Job Type (e.g., `HTTP Webhook`). The configuration form will render dynamically.
   - For a webhook, you can use `https://httpbin.org/anything` with a method of `POST` to safely test responses.
   - Choose a schedule (One-time, Cron, or Interval).
   - Click **Create Schedule**.
3. **View & Manage**:
   - Switch to the **View Schedules** tab.
   - You can manually trigger a schedule to run immediately, or delete it.
4. **Monitor Execution**:
   - Check the terminal where `npm run dev` is running to see logs from the Worker.
   - Open the Temporal UI at **http://localhost:8080** to see deep execution history, retries, and activity traces.

---

## 🐳 Dockerizing the Application

When you are ready to run the API and Worker inside Docker alongside Temporal, you don't need to change any code.

Two Dockerfiles are provided:
- `Dockerfile.api`: Builds and serves the Express app and static UI files.
- `Dockerfile.worker`: Builds and runs the headless Temporal worker.

To bring up the entire stack (Temporal + API + Worker) via Docker:

```bash
cd compose
docker compose up -d --build app-api app-worker
```
*(The API will still be accessible on `http://localhost:3000`)*

---

## 🛠 Extending the System (Adding a New Job Type)

Adding a new job type is designed to be frictionless.

1. **Create the Workflow**: Add a new exported workflow function in `src/worker/workflows/` (e.g., `myNewWorkflow.ts`).
2. **Create the Schema**: Define a Zod schema for the expected payload in `src/shared/schemas/`.
3. **Register It**: Add a new entry to `JOB_REGISTRY` in `src/shared/jobRegistry.ts` linking your schema, UI fields, and workflow function name.

The UI will automatically fetch the new definition, render the fields, and the API will automatically validate incoming requests against your new schema.
