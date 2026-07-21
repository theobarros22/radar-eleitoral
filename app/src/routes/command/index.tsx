import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Ban, Boxes, Building2, CreditCard, Database, Download, FileText,
  Fingerprint, Gauge, KeyRound, LayoutDashboard, LockKeyhole, LogOut, RefreshCw,
  ServerCog, Shield, Users, MapPin, Search, Plus,
} from "lucide-react";
import { useAuth } from "~/auth/AuthProvider";
import { Logo } from "~/components/Logo";
import { usePlatformAdmin } from "~/hooks/usePlatformAdmin";
import { useCampaignContext } from "~/campaign/CampaignProvider";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";

type Tab = "campanhas" | "geral" | "projetos" | "clientes" | "acessos" | "assinaturas" | "relatorios" | "auditoria";
const ROLES = ["admin", "coordenador", "juridico", "marketing", "trafego", "equipe_rua", "leitura", "partido"];
const PLANS = ["starter", "pro", "enterprise"];

const PROJECTS = [
  {
    id: "radar_eleitoral",
    name: "Radar Eleitoral IA",
    domain: "radareleitoral.ia.br",
    purpose: "Inteligencia territorial, eleitoral e operacional para campanhas.",
    color: "#58FF3A",
    modules: ["Geointeligencia", "Scores territoriais", "Narrativas", "Monitoramento", "Relatorios"],
  },
  {
    id: "sinal_verde",
    name: "Sinal Verde",
    domain: "sinalverde.ia.br",
    purpose: "Compliance eleitoral por IA e controle jurdico de comunicacao.",
    color: "#35D07F",
    modules: ["Compliance IA", "Revisao juridica", "Portal do advogado", "Auditoria"],
  },
];

function downloadCsv(filename: string, rows: any[]) {
  if (!rows.length) return;
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [columns.join(","), ...rows.map((row) => columns.map((column) => escape(row[column])).join(","))].join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function ConsoleMasterPage() {
  const { isPlatformAdmin, role, loading: checkingAccess } = usePlatformAdmin();
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("campanhas");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: result, error } = await invokeEdgeFunction("admin-console", { body: { action: "overview" } });
    setMessage(error ? error.message : "");
    setData(result ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isPlatformAdmin) void load();
    else if (!checkingAccess) setLoading(false);
  }, [checkingAccess, isPlatformAdmin, load]);

  async function action(body: Record<string, unknown>) {
    setMessage("Executando comando administrativo...");
    const { error } = await invokeEdgeFunction("admin-console", { body });
    if (error) setMessage(`Erro: ${error.message}`);
    else {
      setMessage("Comando executado com sucesso.");
      await load();
    }
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login?mode=reset`,
    });
    setMessage(error ? `Erro: ${error.message}` : `Recuperacao enviada para ${email}.`);
  }

  const diagnostics = useMemo(() => {
    const users = data?.users ?? [];
    const plans = data?.plans ?? [];
    const campaigns = data?.campaigns ?? [];
    const usage = data?.usage ?? [];
    const payments = data?.payments ?? [];
    return {
      clients: campaigns.length,
      users: users.length,
      activeUsers: users.filter((item: any) => item.last_sign_in_at && !item.banned_until).length,
      suspended: users.filter((item: any) => item.banned_until).length,
      activePlans: plans.filter((item: any) => item.active).length,
      usage: usage.reduce((sum: number, item: any) => sum + Number(item.used ?? 0), 0),
      reports: data?.reports?.length ?? 0,
      pendingKeys: data?.accessKeys?.filter((key: any) => !key.used_at && new Date(key.expires_at) > new Date()).length ?? 0,
      pendingPayments: payments.filter((item: any) => ["created", "pending", "overdue"].includes(item.status)).length,
      revenue: payments
        .filter((item: any) => ["received", "confirmed"].includes(item.status))
        .reduce((sum: number, item: any) => sum + Number(item.amount_cents ?? 0), 0),
    };
  }, [data]);

  if (checkingAccess || loading) return <Loading />;
  if (!isPlatformAdmin) return <Restricted />;

  const items: Array<{ id: Tab; label: string; icon: typeof Activity }> = [
    { id: "campanhas", label: "Campanhas", icon: Boxes },
    { id: "geral", label: "Visao Geral", icon: LayoutDashboard },
    { id: "projetos", label: "DNA dos Projetos", icon: Fingerprint },
    { id: "clientes", label: "Clientes", icon: Building2 },
    { id: "acessos", label: "Acessos e Permissoes", icon: Users },
    { id: "relatorios", label: "Relatorios", icon: FileText },
    { id: "auditoria", label: "Seguranca e Auditoria", icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-[#070A08] text-on-surface flex font-mono">
      <aside className="fixed inset-y-0 left-0 w-72 bg-[#0B100D] border-r border-[#203127] flex flex-col">
        <div className="p-6 border-b border-[#203127]">
          <Logo width={210} className="mb-5" />
          <p className="text-primary text-[10px] tracking-[.25em]">SINAL VERDE ECOSSISTEMA</p>
          <h1 className="text-xl font-black mt-2">Central de Comando</h1>
          <p className="text-[10px] text-outline mt-1">Administracao geral da operacao</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left text-xs border transition-colors ${
                tab === item.id ? "border-primary/40 bg-primary/10 text-primary" : "border-transparent text-outline hover:text-on-surface hover:bg-white/5"
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-[#203127]">
          <p className="text-[9px] text-outline truncate mb-3">{user?.email}</p>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/dashboard/" className="border border-[#294132] p-2 text-center text-[9px] text-outline hover:text-primary">ABRIR RADAR</Link>
            <button onClick={() => void signOut()} className="border border-[#294132] p-2 text-[9px] text-outline hover:text-critical flex items-center justify-center gap-1"><LogOut className="w-3 h-3"/> SAIR</button>
          </div>
        </div>
      </aside>

      <div className="ml-72 flex-1 min-w-0">
        <header className="h-20 px-8 border-b border-[#203127] bg-[#0B100D]/90 flex items-center justify-between sticky top-0 z-20">
          <div>
            <p className="text-[9px] text-primary tracking-[.2em]">ADMINISTRACAO DA PLATAFORMA // {role?.toUpperCase()}</p>
            <h2 className="text-xl font-bold">{items.find((item) => item.id === tab)?.label}</h2>
          </div>
          <button onClick={load} className="border border-[#294132] text-outline hover:text-primary px-3 py-2 text-[10px] flex gap-2"><RefreshCw className="w-3.5 h-3.5"/> ATUALIZAR DADOS</button>
        </header>

        <main className="p-8">
          {message && <div className="mb-4 border border-primary/30 bg-primary/5 text-primary px-4 py-3 text-xs">{message}</div>}
          {tab === "campanhas" && <Campanhas />}
          {tab === "geral" && <General diagnostics={diagnostics} data={data} />}
          {tab === "projetos" && <ProjectDna diagnostics={diagnostics} data={data} />}
          {tab === "clientes" && <Clients rows={data?.campaigns ?? []} members={data?.members ?? []} action={action} />}
          {tab === "acessos" && <Accesses users={data?.users ?? []} members={data?.members ?? []} action={action} reset={resetPassword} />}
          {tab === "assinaturas" && <Subscriptions plans={data?.plans ?? []} usage={data?.usage ?? []} users={data?.users ?? []} action={action} />}
          {tab === "relatorios" && <Reports rows={data?.reports ?? []} />}
          {tab === "auditoria" && <Audit audits={data?.audits ?? []} keys={data?.accessKeys ?? []} />}
        </main>
      </div>
    </div>
  );
}

function General({ diagnostics, data }: any) {
  return <div className="space-y-6">
    <div className="grid grid-cols-4 gap-4">
      <Metric label="CLIENTES / OPERACOES" value={diagnostics.clients} icon={Building2}/>
      <Metric label="USUARIOS ATIVOS" value={diagnostics.activeUsers} icon={Users}/>
      <Metric label="ASSINATURAS ATIVAS" value={diagnostics.activePlans} icon={CreditCard}/>
      <Metric label="CONSUMO REGISTRADO" value={diagnostics.usage} icon={Gauge}/>
      <Metric label="RELATORIOS GERADOS" value={diagnostics.reports} icon={FileText}/>
      <Metric label="CHAVES PENDENTES" value={diagnostics.pendingKeys} icon={KeyRound}/>
    </div>
    <div className="grid grid-cols-1 gap-5">
      <Panel title="ATIVIDADE ADMINISTRATIVA RECENTE">{(data?.audits ?? []).slice(0,10).map((row:any)=><Line key={row.id} left={row.acao} right={new Date(row.created_at).toLocaleString("pt-BR")}/>)}</Panel>
    </div>
  </div>;
}
function ProjectDna({ diagnostics, data }: any) {
  return <div className="grid grid-cols-2 gap-6">
    {PROJECTS.map((project) => {
      const projectCampaigns = (data?.campaigns ?? []).filter((item:any) => !item.product || item.product === project.id);
      return <section key={project.id} className="border border-[#294132] bg-[#0B100D] p-6">
        <div className="flex items-start justify-between border-b border-[#203127] pb-5">
          <div><p className="text-[9px] tracking-[.2em]" style={{color:project.color}}>DNA DO PROJETO</p><h3 className="text-2xl font-black mt-2">{project.name}</h3><p className="text-xs text-outline mt-2">{project.purpose}</p></div>
          <Fingerprint className="w-10 h-10" style={{color:project.color}}/>
        </div>
        <div className="grid grid-cols-3 gap-3 my-5">
          <Mini label="DOMNIO" value={project.domain}/>
          <Mini label="OPERACOES" value={project.id === "radar_eleitoral" ? projectCampaigns.length : "Integrado"}/>
          <Mini label="STATUS" value="Operacional"/>
        </div>
        <p className="text-[9px] text-outline mb-2">CAPACIDADES PRINCIPAIS</p>
        <div className="flex flex-wrap gap-2">{project.modules.map((module)=><span key={module} className="border border-[#294132] bg-white/5 px-2 py-1 text-[9px]">{module}</span>)}</div>
        <div className="mt-6 border-t border-[#203127] pt-5 grid grid-cols-2 gap-3">
          <Mini label="USURIOS TOTAIS" value={diagnostics.users}/>
          <Mini label="RELATORIOS" value={diagnostics.reports}/>
        </div>
      </section>;
    })}
  </div>;
}

function Clients({ rows, members, action }: any) {
  const [selected, setSelected] = useState<string | null>(null);
  const [diasInput, setDiasInput] = useState("7");

  const diasRestantes = (row: any) => {
    if (!row.trial_fim) return null;
    const diff = Math.ceil((new Date(row.trial_fim).getTime() - Date.now()) / 86400000);
    return diff;
  };

  const planoBadge = (row: any) => {
    const plano = row.plano ?? "trial";
    const dias = diasRestantes(row);
    if (plano === "pro") return <span className="px-2 py-0.5 text-[9px] bg-primary/20 text-primary border border-primary/30">PRO</span>;
    if (plano === "basic") return <span className="px-2 py-0.5 text-[9px] bg-blue-500/20 text-blue-400 border border-blue-500/30">BASIC</span>;
    if (dias !== null && dias <= 0) return <span className="px-2 py-0.5 text-[9px] bg-red-500/20 text-red-400 border border-red-500/30">EXPIRADO</span>;
    return <span className="px-2 py-0.5 text-[9px] bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">TRIAL {dias !== null ? `${dias}d` : ""}</span>;
  };

  return (
    <div className="space-y-4">
      <Panel title="CLIENTES E OPERAÇÕES" action={() => downloadCsv("clientes.csv", rows)}>
        {rows.map((row: any) => (
          <div key={row.id}>
            <div
              className="grid gap-3 p-4 border-b border-[#203127] text-xs cursor-pointer hover:bg-white/5 transition-colors"
              style={{ gridTemplateColumns: "2fr 1fr 0.5fr 0.5fr 1fr 1fr" }}
              onClick={() => setSelected(selected === row.id ? null : row.id)}
            >
              <strong className="truncate">{row.nome_candidato ?? "Operação sem nome"}</strong>
              <span className="text-outline">{row.sg_partido} · {row.sg_uf}</span>
              <span className="text-outline">{row.cargo}</span>
              <span className="text-outline">{members.filter((m: any) => m.campanha_id === row.id && m.ativo).length} acessos</span>
              {planoBadge(row)}
              <span className={row.status === "ativa" ? "text-primary" : "text-outline"}>{row.status ?? "ativa"}</span>
            </div>

            {/* Painel de gestão de trial */}
            {selected === row.id && (
              <div className="border-b border-[#203127] bg-[#070A08] p-5 space-y-4">
                <p className="text-[9px] text-primary tracking-widest">GESTAO DE ACESSO — {row.nome_candidato}</p>

                {/* Info atual */}
                <div className="grid grid-cols-3 gap-3">
                  <Mini label="PLANO ATUAL" value={row.plano ?? "trial"} />
                  <Mini label="TRIAL INÍCIO" value={row.trial_inicio ? new Date(row.trial_inicio).toLocaleDateString("pt-BR") : "—"} />
                  <Mini label="TRIAL FIM" value={row.trial_fim ? new Date(row.trial_fim).toLocaleDateString("pt-BR") : "—"} />
                </div>

                {/* Ações rápidas */}
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-[9px] text-outline">DIAS:</span>
                  <select
                    value={diasInput}
                    onChange={e => setDiasInput(e.target.value)}
                    className="bg-[#070A08] border border-[#294132] text-xs p-1.5"
                  >
                    {["3","5","7","10","14","30"].map(d => <option key={d} value={d}>{d} dias</option>)}
                  </select>

                  <button
                    onClick={() => action({ action: "extend-trial", campanhaId: row.id, dias: Number(diasInput) })}
                    className="border border-yellow-500/40 text-yellow-400 px-3 py-1.5 text-[9px] hover:bg-yellow-500/10"
                  >
                    + ESTENDER TRIAL
                  </button>

                  <button
                    onClick={() => action({ action: "grant-full-access", campanhaId: row.id, dias: Number(diasInput) })}
                    className="border border-primary/40 text-primary px-3 py-1.5 text-[9px] hover:bg-primary/10"
                  >
                    ⚡ ACESSO TOTAL ({diasInput}d)
                  </button>

                  <button
                    onClick={() => action({ action: "set-plano", campanhaId: row.id, plano: "pro" })}
                    className="border border-primary/60 bg-primary/10 text-primary px-3 py-1.5 text-[9px] hover:bg-primary/20"
                  >
                    ✓ CONVERTER PARA PAGO
                  </button>

                  <button
                    onClick={() => action({ action: "set-plano", campanhaId: row.id, plano: "trial" })}
                    className="border border-outline/30 text-outline px-3 py-1.5 text-[9px] hover:bg-white/5"
                  >
                    RESETAR TRIAL
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </Panel>
    </div>
  );
}

function Accesses({ users, members, action, reset }: any) {
  return <Panel title="USURIOS, ACESSOS E PERMISSOES" action={() => downloadCsv("usuarios.csv", users)}>{users.map((user:any)=>{const membership=members.find((m:any)=>m.user_id===user.id); return <div key={user.id} className="grid grid-cols-7 gap-2 items-center p-4 border-b border-[#203127] text-[10px]"><strong className="col-span-2 truncate">{user.email}</strong><span>{user.last_sign_in_at?new Date(user.last_sign_in_at).toLocaleDateString("pt-BR"):"Nunca entrou"}</span><select value={membership?.role??"leitura"} disabled={!membership} onChange={e=>action({action:"update-member",memberId:membership.id,role:e.target.value,ativo:membership.ativo})} className="bg-[#070A08] border border-[#294132] p-2">{ROLES.map(r=><option key={r}>{r}</option>)}</select><span className={user.banned_until?"text-critical":"text-primary"}>{user.banned_until?"SUSPENSO":"ATIVO"}</span><button onClick={()=>reset(user.email)} className="border border-warning/40 text-warning p-2">REDEFINIR SENHA</button><button onClick={()=>action({action:"set-user-access",userId:user.id,banned:!user.banned_until})} className="border border-critical/40 text-critical p-2">{user.banned_until?"REATIVAR":"SUSPENDER"}</button></div>})}</Panel>;
}

function Subscriptions({ plans, usage, users, action }: any) {
  return <Panel title="ASSINATURAS E DIAGNOSTICO DE CONSUMO" action={() => downloadCsv("assinaturas.csv", plans)}>{plans.map((plan:any)=>{const user=users.find((u:any)=>u.id===plan.user_id); const total=usage.filter((u:any)=>u.user_id===plan.user_id).reduce((sum:number,u:any)=>sum+u.used,0); return <div key={plan.user_id} className="grid grid-cols-6 gap-3 items-center p-4 border-b border-[#203127] text-xs"><strong className="col-span-2">{user?.email??plan.user_id}</strong><select value={plan.plan_code} onChange={e=>action({action:"update-plan",userId:plan.user_id,planCode:e.target.value,active:plan.active})} className="bg-[#070A08] border border-[#294132] p-2">{PLANS.map(p=><option key={p}>{p}</option>)}</select><span>{total} usos</span><span className={plan.active?"text-primary":"text-critical"}>{plan.active?"ATIVA":"INATIVA"}</span><button onClick={()=>action({action:"update-plan",userId:plan.user_id,planCode:plan.plan_code,active:!plan.active})} className="border border-primary/30 text-primary p-2">{plan.active?"PAUSAR":"ATIVAR"}</button></div>})}</Panel>;
}

function Reports({ rows }: any) {
  return <Panel title="RELATORIOS DOS PROJETOS" action={() => downloadCsv("relatorios.csv", rows)}>{rows.map((row:any)=><Line key={row.id} left={`${row.titulo ?? "Relatorio"} Â· ${row.tipo}`} right={new Date(row.created_at).toLocaleDateString("pt-BR")}/>)}</Panel>;
}

function Audit({ audits, keys }: any) {
  return <div className="grid grid-cols-2 gap-5"><Panel title="LOG DE SEGURANCA" action={()=>downloadCsv("auditoria.csv",audits)}>{audits.map((row:any)=><Line key={row.id} left={row.acao} right={new Date(row.created_at).toLocaleString("pt-BR")}/>)}</Panel><Panel title="CHAVES DE ACESSO" action={()=>downloadCsv("chaves.csv",keys)}>{keys.map((row:any)=><Line key={row.id} left={`${row.email??"sem e-mail"} Â· ${row.product}`} right={row.used_at?"UTILIZADA":"PENDENTE"}/>)}</Panel></div>;
}

function Metric({ label, value, icon: Icon, critical = false }: any) {
  return <div className={`border bg-[#0B100D] p-4 ${critical?"border-critical/35":"border-[#294132]"}`}><div className="flex justify-between text-[9px] text-outline"><span>{label}</span><Icon className={`w-4 h-4 ${critical?"text-critical":"text-primary"}`}/></div><strong className={`text-3xl mt-2 block ${critical?"text-critical":"text-on-surface"}`}>{value}</strong></div>;
}

function Mini({ label, value }: any) {
  return <div className="border border-[#203127] bg-[#070A08] p-3"><p className="text-[8px] text-outline">{label}</p><p className="text-xs text-on-surface mt-1 truncate">{value}</p></div>;
}

function Panel({ title, action, children }: any) {
  return <section className="border border-[#294132] bg-[#0B100D]"><header className="p-4 border-b border-[#203127] flex justify-between"><strong className="text-primary text-[10px] tracking-widest">{title}</strong>{action&&<button onClick={action} className="text-primary flex gap-1 text-[9px]"><Download className="w-3 h-3"/>EXPORTAR CSV</button>}</header><div className="max-h-[65vh] overflow-y-auto">{children}</div></section>;
}

function Line({ left, right }: any) {
  return <div className="flex justify-between gap-3 p-4 border-b border-[#203127] text-[10px]"><span className="truncate">{left}</span><span className="text-outline shrink-0">{right}</span></div>;
}

function Loading() {
  return <div className="min-h-screen bg-[#070A08] flex items-center justify-center"><div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin"/></div>;
}

function Restricted() {
  return <div className="min-h-screen bg-[#070A08] flex items-center justify-center"><div className="border border-critical/40 bg-[#0B100D] p-8 text-center max-w-md"><LockKeyhole className="w-10 h-10 text-critical mx-auto mb-3"/><h1 className="text-critical font-bold">Sala de Guerra Restrita</h1><p className="text-outline text-xs mt-2">Este usuario nao possui permissao administrativa da plataforma.</p><Link to="/login/" className="text-primary text-xs mt-4 inline-block">VOLTAR AO LOGIN</Link></div></div>;
}

function Campanhas() {
  const navigate = useNavigate();
  const { selectCampanha } = useCampaignContext();
  const [campanhas, setCampanhas] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any).from("campanhas").select("*").order("created_at", { ascending: false });
      setCampanhas(data ?? []);
      setCarregando(false);
    })();
  }, []);

  const q = search.toLowerCase();
  const archivedCount = campanhas.filter((c) => c.status === "arquivada").length;
  const filtered = campanhas.filter((c) =>
    (showArchived || c.status !== "arquivada") && (
      (c.nome_candidato || "").toLowerCase().includes(q) ||
      (c.sg_uf || "").toLowerCase().includes(q) ||
      (c.cargo || "").toLowerCase().includes(q)
    ));

  const abrir = (id: string) => {
    selectCampanha(id);
    navigate({ to: "/dashboard/" });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-xs text-outline">{filtered.length} operações visíveis{archivedCount ? ` · ${archivedCount} arquivada${archivedCount > 1 ? "s" : ""}` : ""}</p>
        <div className="flex items-center gap-3">
          {archivedCount > 0 && <button onClick={() => setShowArchived((value) => !value)} className="border border-[#203127] hover:border-primary/50 text-outline hover:text-primary text-xs py-2 px-3 whitespace-nowrap">{showArchived ? "Ocultar arquivadas" : "Ver arquivadas"}</button>}
          <div className="relative w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar candidato, UF ou cargo..." className="w-full bg-[#0B100D] border border-[#203127] text-xs py-2 pl-9 pr-3 focus:border-primary/50 focus:outline-none text-on-surface" />
          </div>
          <Link to="/onboarding/" className="flex items-center gap-2 bg-primary text-black text-xs font-bold py-2 px-4 hover:bg-primary/90 whitespace-nowrap"><Plus className="w-4 h-4" /> Nova Campanha</Link>
        </div>
      </div>
      {carregando ? <p className="text-outline text-xs">Carregando...</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <button key={c.id} onClick={() => abrir(c.id)} className="group text-left border border-[#203127] bg-[#0B100D] p-5 hover:border-primary/50 hover:bg-white/5 transition-all flex flex-col justify-between min-h-[140px]">
              <div>
                <h3 className="font-bold text-sm">{c.nome_candidato}{c.nr_candidato ? ` #${c.nr_candidato}` : ""}</h3>
                <p className="text-[10px] text-outline mt-1 flex items-center gap-1"><MapPin className="w-3 h-3" /> {c.nm_municipio ? `${c.nm_municipio} - ` : ""}{c.sg_uf}</p>
              </div>
              <div className="flex items-center justify-between mt-4">
                <span className="text-[9px] border border-[#203127] px-2 py-0.5 text-outline">{c.cargo || "—"}</span>
                <span className={`text-[9px] font-bold ${c.status === "ativa" ? "text-primary" : "text-outline"}`}>{(c.status || "").toUpperCase()}</span>
              </div>
            </button>
          ))}
          {filtered.length === 0 && <div className="col-span-full py-12 text-center text-outline text-xs border border-dashed border-[#203127]">Nenhuma campanha cadastrada ainda. Clique em Nova Campanha.</div>}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/command/")({ component: ConsoleMasterPage });

