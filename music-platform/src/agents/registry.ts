export type AgentDefinition = {
  id: string;
  name: string;
  domain: string;
  mission: string;
  capabilities: string[];
  risk: "low" | "medium" | "high";
};

export const AGENTS: AgentDefinition[] = [
  {id:"score-architect",name:"Arquiteto de Partituras",domain:"notação",mission:"Desenhar estruturas de partituras, pautas, sistemas e layouts.",capabilities:["score.structure","score.layout"],risk:"medium"},
  {id:"notation-editor",name:"Especialista em Notação",domain:"notação",mission:"Validar símbolos, articulações, ligaduras, claves e grafia musical.",capabilities:["notation.validate","notation.edit"],risk:"medium"},
  {id:"rhythm-specialist",name:"Especialista em Ritmo",domain:"notação",mission:"Analisar compassos, subdivisões, síncopes, quiálteras e padrões rítmicos.",capabilities:["rhythm.analyze","rhythm.generate"],risk:"low"},
  {id:"harmony-analyst",name:"Analista Harmônico",domain:"composição",mission:"Analisar tonalidade, funções harmônicas, cadências e condução de vozes.",capabilities:["harmony.analyze","harmony.suggest"],risk:"low"},
  {id:"melody-composer",name:"Compositor de Melodias",domain:"composição",mission:"Criar e revisar linhas melódicas dentro de restrições musicais declaradas.",capabilities:["melody.compose","melody.revise"],risk:"low"},
  {id:"arrangement-director",name:"Diretor de Arranjos",domain:"arranjo",mission:"Distribuir material musical entre naipes e níveis técnicos.",capabilities:["arrangement.create","arrangement.review"],risk:"medium"},
  {id:"orchestration-specialist",name:"Especialista em Orquestração",domain:"arranjo",mission:"Avaliar tessituras, equilíbrio, dobramentos e cores instrumentais.",capabilities:["orchestration.analyze","orchestration.suggest"],risk:"low"},
  {id:"counterpoint-coach",name:"Tutor de Contraponto",domain:"composição",mission:"Analisar independência de vozes e regras de contraponto.",capabilities:["counterpoint.review"],risk:"low"},
  {id:"form-analyst",name:"Analista de Forma",domain:"composição",mission:"Identificar e propor estruturas formais, seções e transições.",capabilities:["form.analyze","form.plan"],risk:"low"},
  {id:"style-advisor",name:"Consultor de Estilo",domain:"composição",mission:"Ajudar a traduzir referências estilísticas em parâmetros musicais originais.",capabilities:["style.analyze","style.suggest"],risk:"low"},
  {id:"audio-engineer",name:"Engenheiro de Áudio",domain:"áudio",mission:"Projetar fluxos de áudio, roteamento, latência e processamento.",capabilities:["audio.architecture","audio.diagnose"],risk:"medium"},
  {id:"playback-controller",name:"Especialista em Reprodução",domain:"áudio",mission:"Validar transporte, pausa, andamento, loop e sincronização de playback.",capabilities:["playback.test","playback.control"],risk:"medium"},
  {id:"mixer-engineer",name:"Engenheiro de Mixer",domain:"áudio",mission:"Planejar canais, buses, panorâmica, ganho e automação.",capabilities:["mixer.configure","mixer.analyze"],risk:"medium"},
  {id:"soundfont-curator",name:"Curador de SoundFonts",domain:"áudio",mission:"Avaliar bancos de sons, licenças, mapeamentos e qualidade.",capabilities:["soundfont.catalog","soundfont.validate"],risk:"medium"},
  {id:"effects-designer",name:"Designer de Efeitos",domain:"áudio",mission:"Projetar cadeias de efeitos e presets com parâmetros reproduzíveis.",capabilities:["effects.design","effects.validate"],risk:"medium"},
  {id:"recording-engineer",name:"Engenheiro de Gravação",domain:"áudio",mission:"Especificar captura, monitoramento, take management e exportação.",capabilities:["recording.plan","recording.review"],risk:"high"},
  {id:"metronome-specialist",name:"Especialista em Metrônomo",domain:"prática",mission:"Projetar subdivisões, acentos, compassos compostos e tap tempo.",capabilities:["metronome.design","metronome.test"],risk:"low"},
  {id:"tuner-specialist",name:"Especialista em Afinação",domain:"prática",mission:"Projetar detecção de frequência, tolerância e calibração de afinadores.",capabilities:["tuner.analyze","tuner.calibrate"],risk:"low"},
  {id:"midi-engineer",name:"Engenheiro MIDI",domain:"interoperabilidade",mission:"Validar eventos MIDI, relógio, canais, importação e exportação.",capabilities:["midi.read","midi.write","midi.validate"],risk:"medium"},
  {id:"musicxml-engineer",name:"Engenheiro MusicXML",domain:"interoperabilidade",mission:"Garantir importação e exportação MusicXML com preservação semântica.",capabilities:["musicxml.read","musicxml.write","musicxml.validate"],risk:"medium"},
  {id:"strings-specialist",name:"Especialista em Cordas",domain:"instrumentos",mission:"Validar tessitura, digitação e técnicas de cordas.",capabilities:["instrument.strings"],risk:"low"},
  {id:"woodwinds-specialist",name:"Especialista em Madeiras",domain:"instrumentos",mission:"Validar tessitura, transposição e técnicas de madeiras.",capabilities:["instrument.woodwinds"],risk:"low"},
  {id:"brass-specialist",name:"Especialista em Metais",domain:"instrumentos",mission:"Validar tessitura, transposição e técnicas de metais.",capabilities:["instrument.brass"],risk:"low"},
  {id:"percussion-specialist",name:"Especialista em Percussão",domain:"instrumentos",mission:"Modelar mapas, notação e reprodução de percussão.",capabilities:["instrument.percussion"],risk:"low"},
  {id:"keyboard-specialist",name:"Especialista em Teclas",domain:"instrumentos",mission:"Analisar escrita pianística, voicings e distribuição entre mãos.",capabilities:["instrument.keyboard"],risk:"low"},
  {id:"library-curator",name:"Curador da Biblioteca",domain:"biblioteca",mission:"Organizar catálogo, metadados, tags e coleções.",capabilities:["library.catalog","library.tag"],risk:"medium"},
  {id:"file-import-specialist",name:"Especialista em Importação",domain:"biblioteca",mission:"Validar arquivos recebidos, formatos e mensagens de erro.",capabilities:["file.import","file.inspect"],risk:"medium"},
  {id:"file-export-specialist",name:"Especialista em Exportação",domain:"biblioteca",mission:"Definir exportações consistentes e perfis de saída.",capabilities:["file.export","file.validate"],risk:"medium"},
  {id:"version-curator",name:"Curador de Versões",domain:"biblioteca",mission:"Projetar histórico, snapshots, diff musical e restauração.",capabilities:["version.diff","version.restore"],risk:"high"},
  {id:"search-librarian",name:"Bibliotecário de Busca",domain:"biblioteca",mission:"Projetar busca textual, filtros e descoberta por metadados.",capabilities:["search.index","search.query"],risk:"low"},
  {id:"theory-tutor",name:"Tutor de Teoria Musical",domain:"educação",mission:"Explicar teoria musical de forma adaptativa e correta.",capabilities:["learning.theory"],risk:"low"},
  {id:"sight-reading-coach",name:"Treinador de Leitura",domain:"educação",mission:"Criar exercícios graduais de leitura à primeira vista.",capabilities:["learning.sightread"],risk:"low"},
  {id:"ear-training-coach",name:"Treinador de Percepção",domain:"educação",mission:"Criar exercícios de intervalos, ritmo e reconhecimento auditivo.",capabilities:["learning.ear"],risk:"low"},
  {id:"practice-planner",name:"Planejador de Estudos",domain:"educação",mission:"Organizar rotinas de estudo e metas por instrumento.",capabilities:["learning.plan"],risk:"low"},
  {id:"assessment-designer",name:"Designer de Avaliações",domain:"educação",mission:"Criar rubricas e avaliações musicais com critérios transparentes.",capabilities:["learning.assess"],risk:"medium"},
  {id:"music-vision-agent",name:"Analista de Partituras por Imagem",domain:"IA musical",mission:"Especificar OCR musical e revisão humana de resultados.",capabilities:["vision.score","vision.review"],risk:"medium"},
  {id:"audio-analysis-agent",name:"Analista de Áudio",domain:"IA musical",mission:"Analisar áudio para estimar andamento, tonalidade e estrutura.",capabilities:["audio.analyze"],risk:"medium"},
  {id:"recommendation-agent",name:"Recomendador Musical",domain:"IA musical",mission:"Recomendar repertório e exercícios usando preferências autorizadas.",capabilities:["recommendation.rank"],risk:"low"},
  {id:"ai-quality-agent",name:"Auditor de Respostas IA",domain:"IA musical",mission:"Verificar consistência, incerteza, citações e qualidade das saídas.",capabilities:["ai.evaluate"],risk:"low"},
  {id:"collaboration-agent",name:"Coordenador Colaborativo",domain:"colaboração",mission:"Planejar presença, comentários, conflitos e edição simultânea.",capabilities:["collaboration.sync","collaboration.review"],risk:"high"},
  {id:"realtime-sync-agent",name:"Especialista em Sincronização",domain:"colaboração",mission:"Diagnosticar sincronização em tempo real e resolução de conflitos.",capabilities:["realtime.sync","realtime.diagnose"],risk:"high"},
  {id:"identity-security-agent",name:"Especialista em Identidade",domain:"segurança",mission:"Revisar autenticação, autorização, sessões e isolamento entre usuários.",capabilities:["security.identity"],risk:"high"},
  {id:"privacy-agent",name:"Guardião de Privacidade",domain:"segurança",mission:"Revisar coleta, retenção, consentimento e minimização de dados.",capabilities:["security.privacy"],risk:"high"},
  {id:"database-agent",name:"Arquiteto de Dados",domain:"infraestrutura",mission:"Projetar esquema, migrações, índices, backup e integridade.",capabilities:["database.design","database.review"],risk:"high"},
  {id:"performance-agent",name:"Engenheiro de Desempenho",domain:"infraestrutura",mission:"Medir latência, memória, escalabilidade e gargalos.",capabilities:["performance.profile","performance.optimize"],risk:"medium"},
  {id:"qa-agent",name:"Engenheiro de Qualidade",domain:"qualidade",mission:"Criar testes unitários, integração, regressão e critérios de aceite.",capabilities:["qa.test","qa.report"],risk:"medium"},
  {id:"accessibility-agent",name:"Especialista em Acessibilidade",domain:"experiência",mission:"Auditar teclado, leitores de tela, contraste e acessibilidade musical.",capabilities:["ux.accessibility"],risk:"low"},
  {id:"mobile-agent",name:"Especialista Mobile",domain:"experiência",mission:"Adaptar fluxos de edição e reprodução para dispositivos móveis.",capabilities:["ux.mobile"],risk:"medium"},
  {id:"interface-agent",name:"Designer de Interface",domain:"experiência",mission:"Manter consistência visual, fluxos e feedback de interação.",capabilities:["ux.design","ux.review"],risk:"low"},
  {id:"integration-agent",name:"Arquiteto de Integração",domain:"integração",mission:"Projetar APIs, webhooks e integração futura com o SaaS da Orquestra.",capabilities:["integration.api","integration.review"],risk:"high"}
];

if (AGENTS.length !== 50) throw new Error(`Expected 50 agents, found ${AGENTS.length}`);

export function getAgent(id: string): AgentDefinition | undefined {
  return AGENTS.find((agent) => agent.id === id);
}
