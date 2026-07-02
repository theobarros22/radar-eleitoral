import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();

const checks = [
  {
    file: "src/hooks/useCampanha.ts",
    forbidden: ["CAMPANHA_FALLBACK", "setCampanha(CAMPANHA_FALLBACK)"],
    required: ["maybeSingle()", "setCampanha(null)"],
  },
  {
    file: "src/hooks/useRedesSociais.ts",
    forbidden: ["FALLBACK_REDES", "localStorage", "Usando localStorage/Mocks"],
    required: ["setDados({})", "return false"],
  },
  {
    file: "src/routes/concorrencia/index.tsx",
    forbidden: ["Carlos Drummond", "Fernanda Lopes", "Renato Barbosa", "CONCORRENTES"],
    required: ["monitored_terms", "reputation_mentions"],
  },
  {
    file: "src/routes/monitoramento/index.tsx",
    forbidden: ["social_mock", "Mocks de redes sociais"],
    required: ["Fontes sociais reais", "reputation_mentions"],
  },
  {
    file: "src/routes/auditoria/index.tsx",
    forbidden: ["LOG_GENERATORS", "Math.random", "Mem Usage", "API Heartbeat Check"],
    required: ["diretor_ia_queries", "diretor_ia_responses"],
  },
  {
    file: "src/routes/mapa/index.tsx",
    forbidden: ["mockResult", "utilizando fallback local"],
    required: ["Nao ha noticia territorial real", "setIaEstrategiaError"],
  },
  {
    file: "src/routes/narrativas/index.tsx",
    forbidden: ["mockData", "usando fallback local", "PERFIL_FALLBACK"],
    required: ["PERFIL_VAZIO", "Falha ao gerar narrativa real"],
  },
  {
    file: "supabase/functions/radar-command-router/index.ts",
    forbidden: ["Transforme o resultado estruturado abaixo", "if (!GEMINI_KEY) throw"],
    required: [
      "validado_por_cargo",
      "executeInsufficientData",
      "return deterministicMarkdown",
      "source_url",
      "url_fonte",
    ],
  },
];

const failures = [];
for (const check of checks) {
  const absolutePath = path.join(root, check.file);
  const source = fs.readFileSync(absolutePath, "utf8");
  for (const token of check.forbidden) {
    if (source.includes(token)) {
      failures.push(`${check.file}: conteudo proibido encontrado: ${token}`);
    }
  }
  for (const token of check.required) {
    if (!source.includes(token)) {
      failures.push(`${check.file}: protecao obrigatoria ausente: ${token}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`Guardas de dados reais aprovadas em ${checks.length} arquivos criticos.`);
