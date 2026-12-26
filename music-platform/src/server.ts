import Fastify from "fastify";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { Pool } from "pg";
import { z } from "zod";
import { listSpecialists } from "./agents/orchestrator.js";

const app = Fastify({ logger: { level: process.env.LOG_LEVEL || "info" } });
const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6380", { maxRetriesPerRequest: null });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const queue = new Queue("music-agent-tasks", { connection: redis });
const taskSchema = z.object({
  title: z.string().min(3).max(160),
  prompt: z.string().min(5).max(12000),
  agentId: z.string().min(2),
  input: z.record(z.unknown()).optional()
});

app.get("/health", async () => {
  await pool.query("SELECT 1");
  await redis.ping();
  return { status: "ok", service: "music-platform-api", database: "ok", queue: "ok" };
});

app.get("/api/agents", async () => ({ agents: listSpecialists(), total: listSpecialists().length }));

app.post("/api/tasks", async (request, reply) => {
  const parsed = taskSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Dados inválidos", details: parsed.error.flatten() });
  const { title, prompt, agentId, input = {} } = parsed.data;
  const allowed = listSpecialists().some((agent) => agent.id === agentId);
  if (!allowed) return reply.code(404).send({ error: "Agente não encontrado" });
  const inserted = await pool.query(
    "INSERT INTO agent_tasks(title,prompt,agent_id,input) VALUES($1,$2,$3,$4) RETURNING id,status,created_at",
    [title, prompt, agentId, JSON.stringify(input)]
  );
  const task = inserted.rows[0] as { id: string; status: string; created_at: string };
  await queue.add("run-specialist", { taskId: task.id }, { jobId: task.id, attempts: 2, backoff: { type: "exponential", delay: 2000 }, removeOnComplete: 500, removeOnFail: 1000 });
  return reply.code(202).send({ task });
});

app.get("/api/tasks/:id", async (request, reply) => {
  const { id } = request.params as { id: string };
  const result = await pool.query("SELECT id,title,agent_id,status,result,error,created_at,started_at,finished_at FROM agent_tasks WHERE id=$1", [id]);
  if (!result.rowCount) return reply.code(404).send({ error: "Tarefa não encontrada" });
  const events = await pool.query("SELECT event_type,payload,created_at FROM agent_events WHERE task_id=$1 ORDER BY id", [id]);
  return { task: result.rows[0], events: events.rows };
});

const origins = (process.env.CORS_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
app.addHook("onRequest", async (request, reply) => {
  const origin = request.headers.origin;
  if (origin && origins.includes(origin)) {
    reply.header("Access-Control-Allow-Origin", origin);
    reply.header("Vary", "Origin");
    reply.header("Access-Control-Allow-Headers", "content-type,authorization");
    reply.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  }
  if (request.method === "OPTIONS") return reply.code(204).send();
});

const port = Number(process.env.PORT || 8787);
await app.listen({ host: "0.0.0.0", port });
app.log.info({ port }, "Music platform API started");
