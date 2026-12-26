import { Worker } from "bullmq";
import IORedis from "ioredis";
import { Pool } from "pg";
import { runSpecialist } from "./agents/orchestrator.js";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6380", { maxRetriesPerRequest: null });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const worker = new Worker("music-agent-tasks", async (job) => {
  const taskId = String(job.data.taskId);
  const found = await pool.query("SELECT id,title,prompt,agent_id,input FROM agent_tasks WHERE id=$1", [taskId]);
  if (!found.rowCount) throw new Error("Tarefa não encontrada no banco.");
  const task = found.rows[0] as { id: string; title: string; prompt: string; agent_id: string; input: Record<string, unknown> };
  await pool.query("UPDATE agent_tasks SET status='running',started_at=now(),error=NULL WHERE id=$1", [taskId]);
  await pool.query("INSERT INTO agent_events(task_id,agent_id,event_type,payload) VALUES($1,$2,'started',$3)", [taskId, task.agent_id, JSON.stringify({ title: task.title })]);
  try {
    const result = await runSpecialist({ agentId: task.agent_id, task: task.prompt, context: task.input });
    await pool.query("UPDATE agent_tasks SET status='succeeded',result=$2,finished_at=now() WHERE id=$1", [taskId, JSON.stringify(result)]);
    await pool.query("INSERT INTO agent_events(task_id,agent_id,event_type,payload) VALUES($1,$2,'succeeded',$3)", [taskId, task.agent_id, JSON.stringify({ summary: result.summary })]);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    await pool.query("UPDATE agent_tasks SET status='failed',error=$2,finished_at=now() WHERE id=$1", [taskId, message]);
    await pool.query("INSERT INTO agent_events(task_id,agent_id,event_type,payload) VALUES($1,$2,'failed',$3)", [taskId, task.agent_id, JSON.stringify({ message })]);
    throw error;
  }
}, { connection, concurrency: 5 });

worker.on("completed", (job) => console.info("Agent task completed", job.id));
worker.on("failed", (job, error) => console.error("Agent task failed", job?.id, error.message));
console.info("Music agent worker online");
