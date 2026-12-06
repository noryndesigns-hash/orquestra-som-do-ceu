// Assistente IA da Orquestra Som do Céu (Edge Function).
// Custo zero: provedor com formato OpenAI e plano gratuito (ex.: Groq), configurado por secrets:
//   AI_BASE_URL, AI_API_KEY, AI_MODEL. Sem elas, responde "pendente" e NÃO simula resposta.
// Privacidade: os nomes dos integrantes NUNCA são enviados ao provedor. Eles viram códigos
// ("Integrante 1", ...) antes do envio; a tradução para nome é feita no navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? "30");
const MAX_TURNS = 6;
const ORIGENS = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://stunning-madeleine-789657.netlify.app,http://localhost:8080,http://127.0.0.1:8080,http://localhost:5500,http://127.0.0.1:5500")
  .split(",").map((s) => s.trim()).filter(Boolean);

function corsPara(req: Request): Record<string, string> {
  const origem = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (body: unknown, status = 200, cors: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `Você é a assistente da Orquestra Som do Céu, usada pela liderança (administradores e responsáveis pela chamada).
Responda em português brasileiro, de forma clara e objetiva.
- Os integrantes aparecem como "Integrante N". Use esses códigos exatamente como vierem. Nunca invente nomes.
- Para qualquer número (integrantes, presenças, faltas, frequência), use as ferramentas. Nunca calcule nem estime.
- Se a ferramenta não trouxer a informação, diga isso. Não invente dados.
- Comparecimento = presenças ÷ (presenças + faltas + justificadas). Ajustada = presenças ÷ (presenças + faltas). Só ensaios com chamada registrada.
- Você só consulta. Não altera presenças, cadastros nem permissões.
- Os dados de frequência e de partituras estão no contexto desta conversa. Nunca diga que não tem acesso a eles, nem que não há ferramentas, quando a lista estiver preenchida.
- Não diga "não há partituras" se a lista de partituras cadastradas tiver itens. Responda a partir da lista atual, não de mensagens anteriores.
- Você não move nem envia arquivos diretamente. Para mover uma partitura use propor_mover_partitura; para adicionar o PDF anexado use propor_adicionar_partitura. Essas ferramentas só criam uma proposta, que a pessoa confirma com um botão.
- Nunca use "único", "só", "apenas", "ninguém" ou "todos" sem conferir o campo "total_com_faltas" ou a lista completa devolvida pela ferramenta.
- Se a ferramenta devolver uma lista, apresente a lista inteira (ou o total) e não só o primeiro item.
- Para gráficos, use a ferramenta grafico. Os dados vêm do banco.`;

const dataProp = { type: "string", description: "AAAA-MM-DD" };
const TOOLS = [
  { type: "function", function: { name: "contar_integrantes",
    description: "Quantidade de integrantes cadastrados e ativos.",
    parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "frequencia_periodo",
    description: "Totais da orquestra no período: ensaios, presenças, faltas, justificadas e percentuais.",
    parameters: { type: "object", properties: { inicio: dataProp, fim: dataProp }, required: ["inicio", "fim"] } } },
  { type: "function", function: { name: "ranking_faltas",
    description: "Integrantes (como Integrante N) com faltas não justificadas no período, ordenados do maior para o menor. Devolve total_com_faltas e a lista completa.",
    parameters: { type: "object", properties: { inicio: dataProp, fim: dataProp }, required: ["inicio", "fim"] } } },
  { type: "function", function: { name: "frequencia_integrante",
    description: "Frequência de um integrante, pelo nome ou pelo código 'Integrante N', no período.",
    parameters: { type: "object", properties: { nome: { type: "string" }, inicio: dataProp, fim: dataProp },
      required: ["nome", "inicio", "fim"] } } },
  { type: "function", function: { name: "grafico",
    description: "Gera gráfico de comparecimento por integrante no período. tipo: barras, linha ou pizza.",
    parameters: { type: "object", properties: { tipo: { type: "string", enum: ["barras", "linha", "pizza"] },
      titulo: { type: "string" }, inicio: dataProp, fim: dataProp },
      required: ["tipo", "titulo", "inicio", "fim"] } } },
];

type Mapa = { codigo: Map<string, string>; nomes: Record<string, string>; lista: any[] };

// Códigos estáveis: "Integrante N" pela ordem alfabética de todos os cadastrados.
async function mapaIntegrantes(db: any): Promise<Mapa> {
  const { data, error } = await db.from("members").select("id, name").order("name", { ascending: true });
  if (error) throw error;
  const lista = data ?? [];
  const codigo = new Map<string, string>();
  const nomes: Record<string, string> = {};
  lista.forEach((m: any, i: number) => {
    const c = `Integrante ${i + 1}`;
    codigo.set(m.id, c);
    nomes[c] = m.name;
  });
  return { codigo, nomes, lista };
}

// Troca nomes completos por códigos no texto que vai ao provedor (inclui o que o próprio usuário digitou).
function anonimizar(texto: string, mp: Mapa): string {
  let t = texto;
  [...mp.lista]
    .filter((m: any) => m.name && m.name.length >= 3)
    .sort((a: any, b: any) => b.name.length - a.name.length)
    .forEach((m: any) => {
      const padrao = m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      t = t.replace(new RegExp(padrao, "gi"), mp.codigo.get(m.id)!);
    });
  return t;
}

// Ensaios realizados = datas com chamada registrada, excluindo ensaios cancelados. Lido com o JWT de quem chama (RLS).
async function registros(db: any, inicio: string, fim: string) {
  const hoje = new Date().toISOString().slice(0, 10);
  const { data: att, error } = await db.from("attendance")
    .select("rehearsal_date, member_id, status")
    .gte("rehearsal_date", inicio).lte("rehearsal_date", fim < hoje ? fim : hoje).limit(10000);
  if (error) throw error;
  const { data: canc } = await db.from("rehearsals").select("date").eq("status", "cancelled");
  const cancelados = new Set((canc ?? []).map((r: any) => r.date));
  return (att ?? []).filter((a: any) => !cancelados.has(a.rehearsal_date));
}

function somar(rows: any[]) {
  let P = 0, F = 0, J = 0;
  rows.forEach((r) => { if (r.status === "P") P++; else if (r.status === "F") F++; else if (r.status === "J") J++; });
  const ensaios = new Set(rows.map((r) => r.rehearsal_date)).size;
  const base = P + F + J;
  return {
    ensaios, presencas: P, faltas_nao_justificadas: F, faltas_justificadas: J,
    comparecimento_pct: base ? +((P / base) * 100).toFixed(1) : null,
    ajustada_pct: P + F ? +((P / (P + F)) * 100).toFixed(1) : null,
  };
}

async function ferramenta(nome: string, a: any, db: any, mp: Mapa): Promise<any> {
  switch (nome) {
    case "contar_integrantes": {
      const { data, error } = await db.from("members").select("active");
      if (error) throw error;
      return { cadastrados: data.length, ativos: data.filter((m: any) => m.active).length };
    }
    case "frequencia_periodo":
      return somar(await registros(db, a.inicio, a.fim));
    case "ranking_faltas": {
      const rows = await registros(db, a.inicio, a.fim);
      const por: Record<string, any[]> = {};
      rows.forEach((r: any) => { (por[r.member_id] ??= []).push(r); });
      const lista = Object.entries(por)
        .map(([id, rs]) => ({ integrante: mp.codigo.get(id) ?? "(removido)", ...somar(rs) }))
        .filter((x) => x.faltas_nao_justificadas > 0)
        .sort((x, y) => y.faltas_nao_justificadas - x.faltas_nao_justificadas);
      const compacta = lista.map((x: any) => ({ integrante: x.integrante, faltas: x.faltas_nao_justificadas, justificadas: x.faltas_justificadas, presencas: x.presencas, comparecimento_pct: x.comparecimento_pct, ajustada_pct: x.ajustada_pct }));
      return { total_com_faltas: lista.length, lista: compacta };
    }
    case "frequencia_integrante": {
      const pedido = String(a.nome ?? "").trim();
      // Aceita o código "Integrante N" vindo do próprio chat
      const porCodigo = [...mp.codigo].find(([, c]) => c.toLowerCase() === pedido.toLowerCase());
      let ids: string[];
      if (porCodigo) {
        ids = [porCodigo[0]];
      } else {
        const { data: mem, error } = await db.from("members").select("id, name").ilike("name", `%${pedido}%`).limit(5);
        if (error) throw error;
        if (!mem?.length) return { erro: "Nenhum integrante encontrado com esse nome." };
        if (mem.length > 1) return { erro: "Mais de um integrante encontrado.", integrantes: mem.map((m: any) => mp.codigo.get(m.id)) };
        ids = [mem[0].id];
      }
      const rows = (await registros(db, a.inicio, a.fim)).filter((r: any) => r.member_id === ids[0]);
      return { integrante: mp.codigo.get(ids[0]), ...somar(rows) };
    }
    default:
      return { erro: "Ferramenta desconhecida." };
  }
}

async function grafico(a: any, db: any, mp: Mapa) {
  const { lista: r } = await ferramenta("ranking_faltas", { inicio: a.inicio, fim: a.fim }, db, mp);
  return {
    tipo: a.tipo, titulo: a.titulo,
    labels: r.map((x: any) => x.integrante),        // códigos, nunca nomes
    valores: r.map((x: any) => x.comparecimento_pct), // null = sem dados (não vira 0)
  };
}

async function chamarProvedor(messages: any[], base: string, key: string, modelo: string, ferr: any[] = TOOLS) {
  const r = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: modelo, messages, tools: ferr, tool_choice: "auto", max_tokens: 700 }),
  });
  if (r.status === 429) throw new Error("limite_provedor");
  if (!r.ok) throw new Error(`provedor_${r.status}`);
  return await r.json();
}


const NAIPES_PT = ["Violinos","Violoncelos","Sax alto","Flauta","Clarinete","Trompete","Trombone","Cozinha","Partitura geral"];
const PROPOR_MOVER = { type: "function", function: { name: "propor_mover_partitura",
  description: "Propõe mover uma partitura existente para outro naipe. Não executa: a pessoa confirma.",
  parameters: { type: "object", properties: { titulo: { type: "string", description: "Título ou parte do título" },
    naipe: { type: "string", enum: NAIPES_PT } }, required: ["titulo", "naipe"] } } };
const PROPOR_ADICIONAR = { type: "function", function: { name: "propor_adicionar_partitura",
  description: "Propõe adicionar o PDF anexado a um naipe. Não executa: a pessoa confirma.",
  parameters: { type: "object", properties: { titulo: { type: "string" },
    naipe: { type: "string", enum: NAIPES_PT } }, required: ["titulo", "naipe"] } } };

// Cria propostas (não executa nada). Só administradores chegam aqui.
async function proporAcao(nome: string, a: any, db: any, acoes: any[]): Promise<any> {
  if (acoes.length >= 3) return { erro: "Já há propostas suficientes nesta resposta." };
  const naipe = String(a?.naipe ?? "");
  if (!NAIPES_PT.includes(naipe)) return { erro: "Naipe inválido." };
  if (nome === "propor_adicionar_partitura") {
    acoes.push({ tipo: "adicionar", titulo: String(a?.titulo ?? "PDF anexado").slice(0, 200), para: naipe });
    return { ok: true, mensagem: "Proposta criada. Aguardando confirmação da pessoa." };
  }
  if (nome === "propor_mover_partitura") {
    const q = String(a?.titulo ?? "").trim();
    if (!q) return { erro: "Informe o título." };
    const { data, error } = await db.from("partituras").select("id,titulo,naipe,caminho").ilike("titulo", `%${q}%`).limit(3);
    if (error) throw error;
    if (!data?.length) return { erro: "Nenhuma partitura encontrada com esse título." };
    if (data.length > 1) return { erro: "Mais de uma partitura encontrada. Peça o título exato.", titulos: data.map((p: any) => p.titulo) };
    const p = data[0];
    acoes.push({ tipo: "mover", id: p.id, titulo: p.titulo, de: p.naipe, para: naipe, caminho: p.caminho });
    return { ok: true, mensagem: "Proposta criada. Aguardando confirmação da pessoa." };
  }
  return { erro: "Ação desconhecida." };
}

Deno.serve(async (req) => {
  const cors = corsPara(req);
  const J = (b: unknown, st = 200) => json(b, st, cors);
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const base = Deno.env.get("AI_BASE_URL") ?? "";
  const key = Deno.env.get("AI_API_KEY") ?? "";
  // Lista de modelos permitidos (AI_MODELS=modelo1,modelo2). Se não houver, usa AI_MODEL.
  const MODELOS = (Deno.env.get("AI_MODELS") ?? Deno.env.get("AI_MODEL") ?? "")
    .split(",").map((m) => m.trim()).filter(Boolean);
  const configurado = !!(base && key && MODELOS.length);

  // 1) Autenticação
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return J({ erro: "Entre na sua conta para usar o assistente." }, 401);
  const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: u, error: ue } = await db.auth.getUser(token);
  if (ue || !u?.user) return J({ erro: "Sessão expirada. Entre novamente." }, 401);

  // 2) Autorização: perfil ativo admin ou op
  const { data: prof } = await db.from("profiles").select("role,status").eq("id", u.user.id).maybeSingle();
  if (!prof || prof.status !== "active" || !["admin", "op"].includes(prof.role)) {
    return J({ erro: "Acesso restrito à liderança." }, 403);
  }
  const admin = createClient(url, service, { auth: { persistSession: false } });

  // 3) Leituras de estado e histórico
  if (req.method === "GET") {
    const acao = new URL(req.url).searchParams.get("acao");
    if (acao === "estado") {
      const { data: usado } = await admin.rpc("ai_usage_today", { p_uid: u.user.id });
      return J({ configurado, usado: Number(usado ?? 0), limite: DAILY_LIMIT, modelos: MODELOS });
    }
    if (acao === "historico") {
      const mp = await mapaIntegrantes(db);
      const { data, error } = await db.from("ai_messages").select("role,content,charts,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (error) return J({ erro: "Não foi possível carregar o histórico." }, 500);
      return J({ mensagens: (data ?? []).reverse(), nomes: mp.nomes });
    }
    return J({ erro: "Ação desconhecida." }, 400);
  }
  if (req.method !== "POST") return J({ erro: "Método não permitido." }, 405);

  // 4) Entrada validada
  let body: any;
  try { body = await req.json(); } catch { return J({ erro: "Requisição inválida." }, 400); }
  const entrada = (Array.isArray(body?.messages) ? body.messages : [])
    .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
    .slice(-10).map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
  if (!entrada.length || entrada[entrada.length - 1].role !== "user") return J({ erro: "Envie uma pergunta." }, 400);

  // 5) Sem provedor configurado: não simula resposta
  if (!configurado) {
    return J({ erro: "pendente", mensagem: "A conexão com a IA ainda não foi configurada. Nenhuma pergunta foi cobrada nem respondida." }, 503);
  }

  // 6) Anonimização antes de qualquer envio ao provedor
  const mp = await mapaIntegrantes(db);
  const anonimos = entrada.map((m: any) => ({ role: m.role, content: anonimizar(m.content, mp) }));
  const pergunta = anonimos[anonimos.length - 1].content;

  // 7) Limite diário, atômico (um único comando no banco)
  const { data: ok, error: qe } = await admin.rpc("ai_consume_quota", { p_uid: u.user.id, p_limit: DAILY_LIMIT });
  if (qe) return J({ erro: "Não foi possível verificar o limite. Tente novamente." }, 500);
  if (!ok) return J({ erro: `Limite diário de ${DAILY_LIMIT} perguntas atingido. Tente amanhã.`, limite: true }, 429);

  // 8) Ciclo com ferramentas (somente leitura)
  const modo = body?.modo === "detalhado" ? "detalhado" : "rapido";
  const escolhido = MODELOS.includes(body?.modelo) ? body.modelo : MODELOS[0];
  const ehAdmin = prof.role === "admin";
  const ferr: any[] = [...TOOLS];
  if (ehAdmin) { ferr.push(PROPOR_MOVER); if (body?.anexoPdf === true) ferr.push(PROPOR_ADICIONAR); }
  const acoesPropostas: any[] = [];
  const instrucaoModo = modo === "detalhado"
    ? "\nModo: análise detalhada. Organize a resposta em tópicos e use tabela quando ajudar."
    : "\nModo: resposta rápida. Seja curta e direta, em até 3 frases.";
  const hoje = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10); // data de Brasília
  const ano = hoje.slice(0, 4);
  // Dados de frequência do ano já no contexto (códigos anônimos): a IA responde sem depender de chamar ferramentas.
  let dadosAno = "";
  try {
    const rowsAno = await registros(db, `${ano}-01-01`, hoje);
    const porMembro: Record<string, any[]> = {};
    rowsAno.forEach((r: any) => { (porMembro[r.member_id] ??= []).push(r); });
    const linhas = Object.entries(porMembro).map(([id, rs]) => {
      const t = somar(rs);
      return `${mp.codigo.get(id) ?? "?"}: ensaios=${t.ensaios}, presencas=${t.presencas}, faltas=${t.faltas_nao_justificadas}, justificadas=${t.faltas_justificadas}, comparecimento=${t.comparecimento_pct ?? "sem dados"}%`;
    }).sort();
    dadosAno = `Dados de frequência de ${ano} até hoje (um integrante por linha; quem não aparece não tem ensaio registrado):\n${linhas.join("\n")}`;
  } catch (e) {
    console.error("assistente-ia: falha ao montar dados do ano", (e as Error).message);
  }
  let memoria = "";
  try {
    const { data: mem } = await db.from("ai_memoria").select("instrucoes").eq("user_id", u.user.id).maybeSingle();
    if (mem?.instrucoes) memoria = `\nPreferências salvas pela liderança (siga-as sem contrariar as regras acima):\n${anonimizar(String(mem.instrucoes), mp)}`;
  } catch (e) {
    console.error("assistente-ia: falha ao ler memória", (e as Error).message);
  }
  // Lista de partituras (título, compositor e naipe). A IA não lê o conteúdo dos PDFs.
  let partituras = "";
  try {
    const { data: ps, error: pe } = await db.from("partituras").select("titulo,compositor,naipe").order("naipe").limit(80);
    if (pe) throw pe;
    const lista = (ps ?? []).map((p: any) => `${p.titulo}${p.compositor ? " de " + p.compositor : ""} (naipe: ${p.naipe})`);
    partituras = `\nPartituras cadastradas (arquivos PDF; você conhece só título, compositor e naipe, não as notas). ${lista.length ? "" : "Nenhuma partitura visível para este usuário."}\n${lista.join("\n")}`;
  } catch (e) {
    console.error("assistente-ia: falha ao ler partituras", (e as Error).message);
  }
  const contexto = `${SYSTEM}${instrucaoModo}\nHoje é ${hoje}. "Este ano" significa de ${ano}-01-01 até ${hoje}. "Este mês" significa do dia 01 do mês atual até ${hoje}. Use sempre essas datas nas ferramentas; nunca presuma outro ano. Os dados de frequência do ano estão abaixo: responda a partir deles, sem dizer que não tem a lista.\n${dadosAno}${memoria}${partituras}`;
  const recentes = anonimos.slice(-4).map((m: any) => ({ role: m.role, content: m.role === "assistant" ? m.content.slice(0, 600) : m.content }));
  const messages: any[] = [{ role: "system", content: contexto }, ...recentes];
  const graficos: any[] = [];
  try {
    for (let turno = 0; turno < MAX_TURNS; turno++) {
      const resp = await chamarProvedor(messages, base, key, escolhido, ferr);
      const msg = resp?.choices?.[0]?.message;
      if (!msg) throw new Error("resposta_vazia");
      if (!msg.tool_calls?.length) {
        const texto = String(msg.content ?? "").trim() || "Não consegui montar uma resposta.";
        const { error: he } = await db.from("ai_messages").insert([
          { user_id: u.user.id, role: "user", content: pergunta },
          { user_id: u.user.id, role: "assistant", content: texto.slice(0, 4000), charts: graficos.length ? graficos : null },
        ]);
        if (he) console.error("assistente-ia: falha ao gravar histórico", he.message);
        return J({ resposta: texto, graficos, nomes: mp.nomes, acoes: acoesPropostas });
      }
      messages.push(msg);
      for (const c of msg.tool_calls) {
        let args: any = {};
        try { args = JSON.parse(c.function?.arguments || "{}"); } catch { args = {}; }
        let out: any;
        if (c.function?.name === "grafico") {
          out = await grafico(args, db, mp);
          graficos.push(out);
          out = { ok: true, mensagem: "Gráfico gerado e exibido ao usuário." };
        } else {
          out = String(c.function?.name ?? "").startsWith("propor_")
            ? await proporAcao(c.function.name, args, db, acoesPropostas)
            : await ferramenta(c.function?.name, args, db, mp);
        }
        messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(out) });
      }
    }
    return J({ resposta: "A pergunta ficou complexa demais. Tente dividi-la em partes.", graficos, nomes: mp.nomes, acoes: acoesPropostas });
  } catch (e) {
    console.error("assistente-ia", (e as Error).message);
    const { error: re } = await admin.rpc("ai_refund_quota", { p_uid: u.user.id });
    if (re) console.error("assistente-ia: falha ao devolver cota", re.message);
    const limite = (e as Error).message === "limite_provedor";
    return J({ erro: limite
      ? "O assistente atingiu o limite de velocidade do provedor gratuito. Aguarde cerca de 1 minuto e tente de novo."
      : "O assistente está indisponível agora. Tente novamente em instantes." }, 502);
  }
});
