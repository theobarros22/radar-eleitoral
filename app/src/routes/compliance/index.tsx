import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  DollarSign,
  Smartphone,
  FileText,
  ChevronDown,
  ChevronRight,
  Info,
  Zap,
  Bot,
  Users,
} from "lucide-react";

export const Route = createFileRoute("/compliance/")({
  component: CompliancePage,
});

// ─── DADOS ───────────────────────────────────────────────────────────────────

const DATAS_CRITICAS = [
  { data: "4 abr. 2026", evento: "Prazo filiação + domicílio eleitoral (6 meses)", status: "vencido", urgencia: "alta" },
  { data: "30 jun. 2026", evento: "Emissoras proibidas de exibir pré-candidato em programas", status: "vencido", urgencia: "alta" },
  { data: "4 jul. 2026", evento: "Marco de 3 meses para desincompatibilização", status: "vencido", urgencia: "alta" },
  { data: "20–5 ago. 2026", evento: "Janela de convenções partidárias", status: "proximo", urgencia: "media" },
  { data: "15 ago. 2026", evento: "Prazo final para pedido de registro (CANDex)", status: "proximo", urgencia: "alta" },
  { data: "16 ago. 2026", evento: "🟢 INÍCIO DA CAMPANHA — permitido pedir voto", status: "proximo", urgencia: "baixa" },
  { data: "4 out. 2026", evento: "1º turno — campanha encerra na véspera", status: "futuro", urgencia: "baixa" },
  { data: "25 out. 2026", evento: "2º turno (se houver)", status: "futuro", urgencia: "baixa" },
];

const FRASES_RISCO = [
  { tema: "Apresentação", seguro: "Sou pré-candidata e quero debater saúde mental.", arriscado: "Vote em mim para mudar a saúde pública." },
  { tema: "Mobilização", seguro: "Participe do nosso encontro de ideias.", arriscado: "Apoiem nossa candidatura nas urnas." },
  { tema: "Comparação", seguro: "Defendo uma gestão com transparência.", arriscado: "Derrote quem atrasou o Estado." },
  { tema: "Número/urna", seguro: "Estou à disposição do partido.", arriscado: "No dia da eleição, digite 77." },
];

const CHECKLIST_ITEMS = [
  { id: "filiacao", grupo: "Elegibilidade", texto: "Filiação ao Solidariedade regular e deferida", critico: true },
  { id: "domicilio", grupo: "Elegibilidade", texto: "Domicílio eleitoral em SP desde 4 abr. 2026", critico: true },
  { id: "quitacao", grupo: "Elegibilidade", texto: "Quitação eleitoral — sem multas pendentes", critico: true },
  { id: "inelegib", grupo: "Elegibilidade", texto: "Inelegibilidades verificadas com advogado", critico: true },
  { id: "certidoes", grupo: "Documentação", texto: "Certidões criminais (Federal + Estadual 1º e 2º grau)", critico: true },
  { id: "foto", grupo: "Documentação", texto: "Foto oficial: frontal, busto, traje adequado, sem propaganda", critico: false },
  { id: "bens", grupo: "Documentação", texto: "Relação de bens assinada e em via impressa", critico: false },
  { id: "comprova_imp", grupo: "Digital", texto: "Comprovantes de impulsionamentos guardados (criativos + métricas)", critico: true },
  { id: "identificacao", grupo: "Digital", texto: "Todos os conteúdos identificados (sem anonimato)", critico: true },
  { id: "opt_out", grupo: "Digital", texto: "Opt-out funcionando em mensagens eletrônicas", critico: false },
  { id: "base_dados", grupo: "Digital", texto: "Bases de dados separadas (filiados, apoiadores, eventos)", critico: false },
  { id: "cnpj", grupo: "Financeiro", texto: "CNPJ de campanha aberto (somente após pedido de registro)", critico: true },
  { id: "conta", grupo: "Financeiro", texto: "Conta bancária específica de campanha", critico: true },
  { id: "recibos", grupo: "Financeiro", texto: "Sistema de recibos e documentação de gastos operando", critico: true },
  { id: "pix", grupo: "Financeiro", texto: "Relatório de Pix com CPF + valor de cada doação", critico: false },
];

const MATERIAIS_GRAFICOS = [
  { material: "Adesivo em veículo/janela", limite: "Máx. 0,5 m²", risco: "medio" },
  { material: "Justaposição de adesivos", limite: "Proibido se efeito acima de 0,5 m²", risco: "alto" },
  { material: "Microperfurado para-brisa traseiro", limite: "Permitido até extensão total", risco: "baixo" },
  { material: "Outdoor (qualquer formato)", limite: "PROIBIDO — inclusive efeito equivalente", risco: "alto" },
  { material: "Anúncio em jornal padrão", limite: "Até 1/8 de página por edição (máx. 10 por veículo)", risco: "baixo" },
  { material: "Anúncio em revista/tabloide", limite: "Até 1/4 de página por edição", risco: "baixo" },
  { material: "Brinde, camiseta, boné, caneta", limite: "PROIBIDO", risco: "alto" },
  { material: "Bandeira em rua", limite: "Móvel. Colocação 6h, retirada 22h", risco: "baixo" },
];

// ─── COMPONENTES ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    vencido: { label: "Passou", color: "bg-gray-700 text-gray-300" },
    proximo: { label: "Próximo", color: "bg-yellow-500/20 text-yellow-300 border border-yellow-500/40" },
    futuro: { label: "Futuro", color: "bg-blue-500/20 text-blue-300 border border-blue-500/40" },
  };
  const s = map[status] ?? map.futuro;
  return <span className={`text-xs px-2 py-0.5 rounded-full ${s.color}`}>{s.label}</span>;
}

function RiscoBadge({ risco }: { risco: string }) {
  const map: Record<string, string> = {
    alto: "bg-red-500/20 text-red-300 border border-red-500/40",
    medio: "bg-yellow-500/20 text-yellow-300 border border-yellow-500/40",
    baixo: "bg-green-500/20 text-green-300 border border-green-500/40",
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full ${map[risco] ?? map.baixo}`}>{risco.charAt(0).toUpperCase() + risco.slice(1)}</span>;
}

function Section({ title, icon: Icon, children, defaultOpen = true }: {
  title: string; icon: React.ElementType; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-white/10 rounded-xl overflow-hidden mb-4">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-4 bg-white/5 hover:bg-white/8 transition-colors text-left"
      >
        <Icon className="w-5 h-5 text-[#58FF3A]" />
        <span className="font-semibold text-white flex-1">{title}</span>
        {open ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
      </button>
      {open && <div className="px-5 py-4">{children}</div>}
    </div>
  );
}

// ─── PÁGINA ───────────────────────────────────────────────────────────────────

function CompliancePage() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [tabAtiva, setTabAtiva] = useState<"precampanha" | "campanha" | "financeiro" | "digital" | "checklist">("precampanha");

  const toggleCheck = (id: string) => setChecked(prev => ({ ...prev, [id]: !prev[id] }));

  const totalChecklist = CHECKLIST_ITEMS.length;
  const totalMarcados = Object.values(checked).filter(Boolean).length;
  const pct = Math.round((totalMarcados / totalChecklist) * 100);

  const tabs = [
    { id: "precampanha", label: "Pré-Campanha" },
    { id: "campanha", label: "Campanha" },
    { id: "financeiro", label: "Financeiro" },
    { id: "digital", label: "Digital & IA" },
    { id: "checklist", label: "Checklist" },
  ] as const;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <Shield className="w-7 h-7 text-[#58FF3A]" />
          <h1 className="text-2xl font-bold">Compliance Eleitoral</h1>
        </div>
        <p className="text-gray-400 text-sm">Eleições Gerais 2026 — Regras, prazos e checklist jurídico</p>
      </div>

      {/* Alert banner */}
      <div className="flex items-start gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mb-6">
        <AlertTriangle className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
        <div className="text-sm">
          <span className="font-semibold text-yellow-300">Regra de ouro TSE 2026:</span>
          <span className="text-gray-300"> "O que não pode ser explicado, comprovado e rastreado não deve ser feito em campanha."</span>
        </div>
      </div>

      {/* Datas críticas — sempre visível */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Linha do Tempo</h2>
        <div className="grid gap-2">
          {DATAS_CRITICAS.map((d, i) => (
            <div key={i} className={`flex items-center gap-3 rounded-lg px-4 py-3 border ${
              d.status === "proximo" ? "border-yellow-500/30 bg-yellow-500/5" :
              d.status === "vencido" ? "border-white/5 bg-white/3 opacity-60" :
              "border-white/10 bg-white/3"
            }`}>
              <Calendar className="w-4 h-4 text-gray-500 flex-shrink-0" />
              <span className="text-xs text-gray-400 w-32 flex-shrink-0">{d.data}</span>
              <span className="text-sm text-white flex-1">{d.evento}</span>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-white/5 p-1 rounded-xl overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTabAtiva(t.id)}
            className={`flex-1 text-sm py-2 px-3 rounded-lg transition-all whitespace-nowrap ${
              tabAtiva === t.id ? "bg-[#58FF3A] text-black font-semibold" : "text-gray-400 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: PRÉ-CAMPANHA */}
      {tabAtiva === "precampanha" && (
        <div>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className="border border-green-500/30 bg-green-500/5 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span className="font-semibold text-green-300">Pode fazer agora</span>
              </div>
              <ul className="space-y-2 text-sm text-gray-300">
                {[
                  "Mencionar a pré-candidatura",
                  "Apresentar ideias, trajetória e propostas",
                  "Entrevistas, lives, encontros, debates",
                  "Impulsionar conteúdo sem pedido explícito de voto",
                  "Financiamento coletivo prévio (com regras)",
                  "Debate de políticas públicas",
                  "Divulgar atos parlamentares",
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-red-500/30 bg-red-500/5 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <XCircle className="w-5 h-5 text-red-400" />
                <span className="font-semibold text-red-300">Proibido — risco de multa/cassação</span>
              </div>
              <ul className="space-y-2 text-sm text-gray-300">
                {[
                  '"Vote em mim" e equivalentes semânticos',
                  '"Vamos eleger", "apoiem", "tecle na urna"',
                  'Pedir para NÃO votar em alguém',
                  'Outdoor, brinde, showmício',
                  'Impulsionamento sem identificação',
                  'Deepfake ou conteúdo sintético enganoso',
                  'Perfil falso ou anonimato',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-red-400 mt-0.5">✗</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Frases de referência */}
          <div className="border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-white/5 border-b border-white/10">
              <span className="font-semibold text-sm">Frases — Seguro vs. Arriscado</span>
            </div>
            <div className="divide-y divide-white/5">
              {FRASES_RISCO.map((f, i) => (
                <div key={i} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
                  <span className="text-gray-400 font-medium">{f.tema}</span>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-300">{f.seguro}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <XCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-300">{f.arriscado}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CAMPANHA */}
      {tabAtiva === "campanha" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-[#58FF3A]/10 border border-[#58FF3A]/30 rounded-xl p-4">
            <Zap className="w-5 h-5 text-[#58FF3A]" />
            <span className="text-sm text-gray-300">
              <span className="font-semibold text-[#58FF3A]">A partir de 16 de agosto</span> — pedido de voto permitido dentro das regras
            </span>
          </div>

          <div className="border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-white/5 border-b border-white/10 text-sm font-semibold">
              Materiais e Limites Legais
            </div>
            <div className="divide-y divide-white/5">
              {MATERIAIS_GRAFICOS.map((m, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3 text-sm">
                  <span className="text-gray-300 flex-1">{m.material}</span>
                  <span className="text-gray-400 flex-1 text-xs">{m.limite}</span>
                  <RiscoBadge risco={m.risco} />
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="border border-white/10 rounded-xl p-4">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#58FF3A]" />
                Eventos e Rua
              </h3>
              <ul className="space-y-2 text-sm text-gray-300">
                <li>✓ Comício — comunicar polícia 24h antes</li>
                <li>✓ Som fixo em comício: 8h–24h</li>
                <li>✓ Bandeiras móveis: 6h–22h</li>
                <li>✓ Mesas de distribuição em vias públicas</li>
                <li>✓ Carreatas e caminhadas até 22h da véspera</li>
                <li>✓ Carros de som: máx. 80dB a 7m do veículo</li>
                <li className="text-red-300">✗ Trio elétrico fora de comício</li>
                <li className="text-red-300">✗ Showmício — show artístico de promoção</li>
              </ul>
            </div>

            <div className="border border-white/10 rounded-xl p-4">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#58FF3A]" />
                Obrigações em Todo Material Impresso
              </h3>
              <ul className="space-y-2 text-sm text-gray-300">
                <li>1. CNPJ/CPF de quem confeccionou</li>
                <li>2. CNPJ/CPF de quem contratou</li>
                <li>3. Tiragem (quantidade)</li>
              </ul>
              <div className="mt-3 pt-3 border-t border-white/10">
                <p className="text-xs text-red-300">Santinho sem identificação completa = multa automática</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: FINANCEIRO */}
      {tabAtiva === "financeiro" && (
        <div className="space-y-4">
          <div className="border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-white/5 border-b border-white/10 text-sm font-semibold flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#58FF3A]" />
              Sequência Correta — Não Inverter
            </div>
            <div className="divide-y divide-white/5">
              {[
                { n: 1, acao: "Convenção e escolha da candidatura", risco: "Contrato sem base política clara" },
                { n: 2, acao: "Pedido de registro (CANDex)", risco: "CNPJ não é emitido corretamente" },
                { n: 3, acao: "CNPJ eleitoral emitido", risco: "Conta não abre ou abre com erro" },
                { n: 4, acao: "Abertura de conta bancária específica", risco: "Recurso fora da conta = irregularidade" },
                { n: 5, acao: "Emissão de recibo (quando cabível)", risco: "Doação fica mal documentada" },
                { n: 6, acao: "Pagamento rastreável", risco: "Despesa pode ser glosada" },
                { n: 7, acao: "Prestação de contas", risco: "Ausência de prova compromete aprovação" },
              ].map((step) => (
                <div key={step.n} className="flex items-center gap-4 px-4 py-3 text-sm">
                  <div className="w-6 h-6 rounded-full bg-[#58FF3A]/20 border border-[#58FF3A]/40 flex items-center justify-center text-[#58FF3A] text-xs font-bold flex-shrink-0">
                    {step.n}
                  </div>
                  <span className="text-gray-300 flex-1">{step.acao}</span>
                  <span className="text-xs text-red-300 text-right max-w-[200px]">Se inverter: {step.risco}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="border border-green-500/20 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-green-300 mb-3">Pode arrecadar</h3>
              <ul className="space-y-1.5 text-sm text-gray-300">
                <li>✓ Pessoas físicas (dentro dos limites)</li>
                <li>✓ Recursos próprios</li>
                <li>✓ Fundo Partidário e FEFC</li>
                <li>✓ Financiamento coletivo (instituição autorizada)</li>
              </ul>
            </div>
            <div className="border border-red-500/20 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-red-300 mb-3">Proibido</h3>
              <ul className="space-y-1.5 text-sm text-gray-300">
                <li>✗ Pessoa jurídica (empresa) — proibido</li>
                <li>✗ Origem não identificada = irregular</li>
                <li>✗ Dinheiro fora das contas oficiais</li>
              </ul>
            </div>
          </div>

          <div className="border border-blue-500/20 bg-blue-500/5 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-300 mb-2">PIX — Novidade 2026</h3>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li>• Doação por Pix deve identificar CPF do doador</li>
              <li>• Manter relatório: CPF + valor de cada doação</li>
              <li>• Dispensa de recibo não dispensa controle</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB: DIGITAL & IA */}
      {tabAtiva === "digital" && (
        <div className="space-y-4">
          <div className="border border-white/10 rounded-xl p-4">
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#58FF3A]" />
              Impulsionamento — Pré-Campanha (agora)
            </h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex gap-2"><span className="text-green-400">✓</span> Conteúdo orgânico — apresentação, ideias, posicionamentos</li>
              <li className="flex gap-2"><span className="text-green-400">✓</span> Impulsionamento político-eleitoral SEM pedido de voto</li>
              <li className="flex gap-2"><span className="text-green-400">✓</span> Contratação direta com provedor</li>
              <li className="flex gap-2"><span className="text-yellow-400">⚠</span> Identificação inequívoca do conteúdo — obrigatória</li>
              <li className="flex gap-2"><span className="text-yellow-400">⚠</span> Guardar: comprovantes, criativos, métricas, notas</li>
            </ul>
          </div>

          <div className="border border-white/10 rounded-xl p-4">
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#58FF3A]" />
              Impulsionamento — Campanha (a partir de 16/ago)
            </h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex gap-2"><span className="text-green-400">✓</span> CNPJ da campanha em todos os contratos</li>
              <li className="flex gap-2"><span className="text-green-400">✓</span> Provedor com sede e foro no Brasil</li>
              <li className="flex gap-2"><span className="text-yellow-400">⚠</span> Empresa deve estar cadastrada na Justiça Eleitoral</li>
              <li className="flex gap-2"><span className="text-yellow-400">⚠</span> Conteúdo marcado: "Propaganda Eleitoral" + CPF/CNPJ</li>
              <li className="flex gap-2"><span className="text-red-400">✗</span> Só pode impulsionar conteúdo que beneficia quem contratou</li>
            </ul>
          </div>

          <div className="border border-purple-500/20 bg-purple-500/5 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Bot className="w-5 h-5 text-purple-400" />
              <h3 className="font-semibold text-sm text-purple-300">Inteligência Artificial — Regras 2026 (novo)</h3>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-green-300 font-semibold mb-2">Permitido com transparência</p>
                <ul className="space-y-1 text-xs text-gray-300">
                  <li>✓ IA pode auxiliar produção de conteúdo</li>
                  <li>✓ Identificar conteúdo sintético quando norma exigir</li>
                  <li>✓ Respeitar direitos autorais, imagem e voz</li>
                </ul>
              </div>
              <div>
                <p className="text-xs text-red-300 font-semibold mb-2">Vedado / alto risco</p>
                <ul className="space-y-1 text-xs text-gray-300">
                  <li>✗ Deepfake para enganar o eleitor</li>
                  <li>✗ Conteúdo sintético com imagem/voz de candidato em janela vedada</li>
                  <li>✗ IA para desinformar sobre votação ou TSE</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="border border-white/10 rounded-xl p-4">
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-[#58FF3A]" />
              LGPD e Base de Dados
            </h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-green-300 font-semibold mb-2">Organizar</p>
                <ul className="space-y-1 text-gray-300 text-xs">
                  <li>• Separar bases: filiados, apoiadores, eventos, voluntários</li>
                  <li>• Registrar origem, finalidade e autorização</li>
                  <li>• Garantir opt-out em mensagens eletrônicas</li>
                </ul>
              </div>
              <div>
                <p className="text-xs text-red-300 font-semibold mb-2">Proibido</p>
                <ul className="space-y-1 text-gray-300 text-xs">
                  <li>• Comprar listas sem origem lícita</li>
                  <li>• Disparos em massa sem controle de consentimento</li>
                  <li>• Misturar dados públicos e privados sem finalidade clara</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CHECKLIST */}
      {tabAtiva === "checklist" && (
        <div>
          {/* Progress */}
          <div className="border border-white/10 rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">Progresso do Compliance</span>
              <span className="text-[#58FF3A] font-bold">{totalMarcados}/{totalChecklist}</span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full">
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: pct < 40 ? "#ef4444" : pct < 80 ? "#eab308" : "#58FF3A",
                }}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">{pct}% completo</p>
          </div>

          {/* Grupos */}
          {["Elegibilidade", "Documentação", "Digital", "Financeiro"].map(grupo => {
            const items = CHECKLIST_ITEMS.filter(i => i.grupo === grupo);
            return (
              <div key={grupo} className="border border-white/10 rounded-xl overflow-hidden mb-3">
                <div className="px-4 py-2 bg-white/5 border-b border-white/10 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  {grupo}
                </div>
                <div className="divide-y divide-white/5">
                  {items.map(item => (
                    <label key={item.id} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/3 transition-colors">
                      <input
                        type="checkbox"
                        checked={!!checked[item.id]}
                        onChange={() => toggleCheck(item.id)}
                        className="w-4 h-4 rounded accent-[#58FF3A]"
                      />
                      <span className={`text-sm flex-1 ${checked[item.id] ? "line-through text-gray-500" : "text-gray-300"}`}>
                        {item.texto}
                      </span>
                      {item.critico && !checked[item.id] && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 flex-shrink-0">
                          Crítico
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
