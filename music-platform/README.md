# Orquestra Som do Céu — Music Intelligence Platform

Independent music-workstation and AI-agent platform, designed to integrate with the existing Orquestra Som do Céu SaaS through authenticated APIs.

## Current foundation (phase 1)

- 50 specialist agent definitions with unique IDs, missions, domains, capabilities and risk levels.
- Central task API, PostgreSQL persistence, Redis/BullMQ queue and separate worker process.
- LLM-backed specialist execution through a server-side OpenAI key.
- Task status and event history endpoints.
- Docker Compose for local PostgreSQL and Redis.

**Important:** this is the backend foundation, not the finished music editor. The current worker invokes a specialist for a bounded text task; it does not yet edit scores, manipulate audio, deploy code or execute arbitrary tools. Those capabilities will be added as audited tool adapters with explicit permission scopes and approval gates.

## Run locally

1. Install Node.js 22+ and Docker Desktop.
2. Copy `.env.example` to `.env` and set `OPENAI_API_KEY`.
3. Start infrastructure: `docker compose up -d`.
4. Install dependencies: `npm install`.
5. Start API: `npm run dev`.
6. In another terminal start worker: `npm run worker`.

API defaults to http://localhost:8787.

## Endpoints

- `GET /health` — checks API, PostgreSQL and Redis.
- `GET /api/agents` — returns all 50 specialists.
- `POST /api/tasks` — queues a task for a named specialist.
- `GET /api/tasks/:id` — returns task state and event log.

Example request:

```json
{
  "title": "Review a brass arrangement",
  "prompt": "Review this arrangement plan and identify range and balance risks.",
  "agentId": "brass-specialist",
  "input": { "instrumentation": ["trumpet", "horn", "trombone"] }
}
```

## Architecture and next implementation gates

1. Add authentication, tenant isolation, rate limits, quotas and audit policies before public deployment.
2. Add a typed tool registry. Read-only tools can run within agent scopes; destructive, financial, publishing, file-write and account actions must require explicit approval.
3. Integrate a score engine (MusicXML-first domain model plus a notation renderer/editor), audio engine, MIDI I/O and sound-bank licensing review.
4. Add durable score storage, revisions, collaboration protocol and object storage.
5. Add integration adapters for the existing SaaS; keep the standalone platform independently deployable.
6. Add unit, integration, browser and musical-regression test suites before production rollout.

## Security

Never commit real API keys, database passwords or service-role tokens. Rotate the local development password before any shared deployment. The current API is a development scaffold and must not be exposed publicly until authentication, authorization, rate limiting, CORS policy and production secrets are configured.
