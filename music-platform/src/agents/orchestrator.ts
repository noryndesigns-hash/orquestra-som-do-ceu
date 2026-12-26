import OpenAI from "openai";
import { AGENTS, getAgent } from "./registry.js";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const model = process.env.OPENAI_MODEL || "gpt-4.1";
const maxSteps = Number(process.env.AGENT_MAX_STEPS || 6);

export type AgentRunInput = { agentId: string; task: string; context?: Record<string, unknown> };
export type AgentRunOutput = { agentId: string; agentName: string; summary: string; output: string; checks: string[] };

export async function runSpecialist(input: AgentRunInput): Promise<AgentRunOutput> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY não configurada. Configure o segredo no backend.");
  const agent = getAgent(input.agentId);
  if (!agent) throw new Error("Agente não encontrado.");
  const response = await client.chat.completions.create({
    model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: [
        "Você é um agente especialista do Orquestra Som do Céu Music Intelligence Platform.",
        `Identidade: ${agent.name}. Domínio: ${agent.domain}. Missão: ${agent.mission}`,
        `Capacidades declaradas: ${agent.capabilities.join(", ")}.`,
        "Trabalhe apenas no escopo da tarefa. Não afirme que executou ações externas, alterou arquivos, publicou ou testou algo sem ferramenta real.",
        "Não solicite nem revele segredos. Se faltar informação, declare as hipóteses e os riscos.",
        "Retorne JSON com summary, output e checks (array de verificações recomendadas).",
        `Limite de planejamento: ${maxSteps} etapas. Não crie subagentes infinitos.`
      ].join("\n") },
      { role: "user", content: JSON.stringify({ task: input.task, context: input.context ?? {} }) }
    ]
  });
  const raw = response.choices[0]?.message.content || "{}";
  let parsed: { summary?: string; output?: string; checks?: string[] };
  try { parsed = JSON.parse(raw); } catch { throw new Error("O agente retornou uma resposta fora do JSON esperado."); }
  return {
    agentId: agent.id,
    agentName: agent.name,
    summary: String(parsed.summary || "Tarefa concluída."),
    output: String(parsed.output || raw),
    checks: Array.isArray(parsed.checks) ? parsed.checks.map(String) : []
  };
}

export function listSpecialists() {
  return AGENTS.map(({ id, name, domain, mission, capabilities, risk }) => ({ id, name, domain, mission, capabilities, risk }));
}
