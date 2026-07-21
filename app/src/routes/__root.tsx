import { createRootRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  LayoutDashboard,
  Map,
  Target,
  BarChart3,
  FileText,
  Shield,
  Settings,
  Swords,
  AlertTriangle,
  Megaphone,
  Activity,
  GitCompare,
  Trophy,
  BrainCircuit,
  UserPlus,
  Crosshair,
  ClipboardList,
  MapPinned,
  CheckCircle,
  Users,
  GitBranch,
  Flame,
  LogOut,
  Crown,
  Telescope,
  Newspaper,
  HelpCircle,
  TrendingUp,
} from "lucide-react";
import { Logo } from "~/components/Logo";
import { PartyLogo } from "~/components/PartyLogo";
import "~/styles/app.css";
import "leaflet/dist/leaflet.css";
import { useCampanha } from "~/hooks/useCampanha";
import { useAuth } from "~/auth/AuthProvider";
import { usePlatformAdmin } from "~/hooks/usePlatformAdmin";
import { TrialBanner } from "~/components/ui/PlanGate";
import { useProductTour } from "~/hooks/useProductTour";
import { useRef } from "react";
import { CampaignProvider } from "~/campaign/CampaignProvider";
import { useFeatureFlags } from "~/hooks/useFeatureFlags";
import { useCobertura } from "~/hooks/useCobertura";

// IDs de tour mapeados por rota
const TOUR_IDS: Record<string, string> = {
  "/master/": "tour-master",
  "/command/": "tour-command",
  "/dashboard/": "tour-dashboard",
  "/mapa/": "tour-mapa",
  "/ranking/": "tour-ranking",
  "/diagnostico/": "tour-diagnostico",
  "/analise/candidato/": "tour-dna",
  "/receptividade/": "tour-receptividade",
  "/concorrencia/": "tour-concorrencia",
  "/narrativas/": "tour-narrativas",
  "/simulador/": "tour-simulador",
  "/execucao/": "tour-execucao",
  "/relatorios/": "tour-relatorios",
  "/copilot/": "tour-copilot",
  "/crise/": "tour-crise",
  "/monitoramento/": "tour-monitoramento",
  "/incidentes/": "tour-incidentes",
  "/espectro/": "tour-espectro",
  "/onboarding/": "tour-onboarding",
  "/config/": "tour-config",
  "/auditoria/": "tour-auditoria",
};

const NAV_SECTIONS = [
  {
    label: "INTELIGENCIA",
    items: [
      { to: "/warroom/", label: "War Room", icon: Swords },
      { to: "/dashboard/", label: "Dashboard", icon: LayoutDashboard },
      { to: "/mapa/", label: "Mapa Tatico", icon: Map },
    ],
  },
  {
    label: "TERRITORIO",
    items: [
      { to: "/ranking/", label: "Ranking Territorial", icon: Trophy },
      { to: "/diagnostico/", label: "Diagnostico", icon: MapPinned },
      { to: "/diligencia/", label: "Dossiê de Diligência", icon: Telescope },
    ],
  },
  {
    label: "ESTRATEGIA",
    items: [
      { to: "/meta/", label: "Planejador de Meta", icon: Target },
      { to: "/analise/candidato/", label: "DNA do Candidato", icon: Target },
      { to: "/receptividade/", label: "Receptividade Proxy", icon: GitCompare },
      { to: "/concorrencia/", label: "Radar Concorrencia", icon: Crosshair },
      { to: "/narrativas/", label: "Central de Narrativas", icon: Megaphone },
      { to: "/simulador/", label: "Simulador de Cenarios", icon: GitBranch },
    ],
  },
  {
    label: "ACAO",
    items: [
      { to: "/operacao/", label: "Operacao", icon: Activity },
      { to: "/execucao/", label: "Plano de Acao", icon: ClipboardList },
      { to: "/relatorios/", label: "Relatorio Executivo", icon: FileText },
      { to: "/performance/", label: "Central de Tráfego", icon: TrendingUp },
    ],
  },
  {
    label: "MONITORAMENTO",
    items: [
      { to: "/copilot/", label: "Pergunte ao Radar", icon: BrainCircuit },
      { to: "/crise/", label: "Radar de Crise", icon: Flame },
      { to: "/incidentes/", label: "Radar de Incidentes", icon: AlertTriangle },
      { to: "/monitoramento/", label: "Monitoramento", icon: Activity },
      { to: "/espectro/", label: "Espectro Ideologico", icon: Telescope },
      { to: "/audiencia/", label: "Audiência", icon: Users },
      { to: "/biblioteca/", label: "Biblioteca", icon: Newspaper },
      { to: "/memoria/", label: "Memória Estratégica", icon: BrainCircuit },
    ],
  },
  {
    label: "ADMINISTRACAO",
    items: [
      { to: "/onboarding/", label: "Onboarding", icon: UserPlus },
      { to: "/config/", label: "Central Admin", icon: Settings },
      { to: "/auditoria/", label: "Auditoria", icon: Shield },
      { to: "/compliance/", label: "Compliance Juridico", icon: CheckCircle },
    ],
  },
] as const;

function Sidebar() {
  const { campanha, loading } = useCampanha();
  const { user, signOut } = useAuth();
  const { isPlatformAdmin } = usePlatformAdmin();
  const { startTour } = useProductTour();
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { flags } = useFeatureFlags();
  const { cobertura } = useCobertura(campanha?.sg_uf);

  const handleTourMouseEnter = () => {
    hoverTimer.current = setTimeout(() => startTour(true), 800);
  };

  const handleTourMouseLeave = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
  };

  // Filtrar secoes por feature flag (ativa = true ou ausente no bd assume true)
  const filteredNavSections = NAV_SECTIONS.map(section => {
    return {
      ...section,
      items: section.items.filter(item => {
        // Se a rota existir nas flags e for false, esconde
        if (flags[item.to] === false) return false;
        // Strip a última barra para bater com a flag (ex: /compliance/)
        const normalizedTo = item.to.endsWith('/') && item.to.length > 1 ? item.to.slice(0, -1) : item.to;
        if (flags[normalizedTo] === false) return false;
        return true;
      })
    }
  }).filter(section => section.items.length > 0);

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 bg-[#0E0E0E] border-r border-surface-border flex flex-col z-50">
      {/* Logo */}
      <div className="p-4 flex flex-col items-center border-b border-surface-border">
        <Logo width={190} />
      </div>

      {/* Campanha ativa */}
      <div id="tour-campanha-ativa" className="px-3 py-3 border-b border-surface-border">
        <div className="bg-surface-subtle border border-surface-border p-3">
          <p className="text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>CAMPANHA ATIVA</p>
          {loading ? (
            <p className="text-on-surface text-sm font-medium mt-1 animate-pulse">Carregando...</p>
          ) : campanha ? (
            <div className="flex flex-col gap-2 mt-1">
              <div className="flex items-center gap-2">
                <PartyLogo sigla={(campanha as any).sg_partido ?? ""} size="md" />
                <div className="min-w-0">
                  <p className="text-on-surface text-sm font-medium truncate">
                    {campanha.nome_candidato} {campanha.nr_candidato ? `#${campanha.nr_candidato}` : ""}
                  </p>
                  <p className="text-data-sm text-on-surface-variant mt-0.5">
                    {(campanha as any).sg_partido} · {campanha.sg_uf} · {campanha.cargo}
                  </p>
                </div>
              </div>
              {cobertura && cobertura.length > 0 && (
                <div className="mt-2 grid grid-cols-2 gap-1">
                  {cobertura.map(c => (
                    <div
                      key={c.dimensao}
                      className="px-1.5 py-1 border border-surface-border bg-surface-high flex items-center justify-between group relative cursor-help"
                    >
                      <span className="text-[8px] text-outline font-mono uppercase truncate" title={c.dimensao}>
                        {c.dimensao.replace("noticias_7d", "notícias")}
                      </span>
                      <span className="text-[9px] text-primary font-bold">{c.cobertura_pct}%</span>
                      
                      <div className="absolute left-0 bottom-full mb-1 hidden group-hover:block w-40 bg-[#050505] border border-surface-border p-1.5 z-50 text-[9px] shadow-lg">
                        <p className="text-on-surface font-mono">{c.detalhe}</p>
                        <p className="text-outline text-[8px] mt-1 border-t border-surface-border/50 pt-1">
                          estimativa baseada em eleições anteriores, não é previsão de resultado
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-on-surface text-sm font-medium mt-1">Nenhum candidato ativo</p>
          )}
        </div>
      </div>

      {/* Navegacao */}
      <nav className="flex-1 overflow-y-auto py-2">
        {isPlatformAdmin && (
          <div className="mb-3">
            <Link
              to="/command/"
              className="flex items-center justify-center gap-2 px-4 py-2 mx-2 text-primary border border-primary/30 bg-primary/5 hover:bg-primary hover:text-[#050505] transition-colors text-xs font-bold"
              style={{ boxShadow: "0 0 12px rgba(88, 255, 58, 0.2)" }}
            >
              ← Central de Comando
            </Link>
          </div>
        )}
        {filteredNavSections.map((section) => (
          <div key={section.label} className="mb-3">
            <p className="text-label-caps text-on-surface-variant/50 px-4 py-1.5" style={{ fontSize: "10px" }}>
              {section.label}
            </p>
            {section.items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                id={TOUR_IDS[item.to]}
                className="flex items-center gap-3 px-4 py-2 mx-2 text-on-surface-variant hover:text-primary hover:bg-surface-high transition-colors text-sm"
                activeProps={{
                  className: "!text-primary !bg-surface-high border-l-2 !border-primary font-bold",
                  style: { boxShadow: "0 0 8px rgba(88, 255, 58, 0.1)" },
                }}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>

      {/* Rodape */}
      <div className="p-4 border-t border-surface-border">
        <div className="mb-3 text-[9px] text-outline font-mono truncate" title={user?.email}>
          {user?.email}
        </div>
        <button
          id="tour-btn-tour"
          onClick={() => startTour(true)}
          onMouseEnter={handleTourMouseEnter}
          onMouseLeave={handleTourMouseLeave}
          className="w-full mb-2 border border-surface-border text-outline py-2 text-label-caps tracking-widest hover:border-primary/40 hover:text-primary/60 transition-all flex items-center justify-center gap-2"
        >
          <HelpCircle className="w-3.5 h-3.5" /> TOUR DO SISTEMA
        </button>
        <button
          onClick={() => void signOut()}
          className="w-full mb-2 border border-surface-border text-outline py-2 text-label-caps tracking-widest hover:border-critical hover:text-critical transition-all flex items-center justify-center gap-2"
        >
          <LogOut className="w-3.5 h-3.5" /> SAIR
        </button>
        <button className="w-full border border-primary text-primary py-2 text-label-caps tracking-widest hover:bg-primary hover:text-[#050505] transition-all duration-300 active:brightness-125">
          EXECUTAR COMANDO
        </button>
      </div>
    </aside>
  );
}

function TopBar() {
  return (
    <header className="fixed top-0 left-64 right-0 h-12 bg-[#0E0E0E]/80 glass border-b border-surface-border flex items-center justify-between px-6 z-40">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" style={{ boxShadow: "0 0 6px rgba(88, 255, 58, 0.5)" }} />
          <span className="text-label-caps text-primary" style={{ fontSize: "10px" }}>SYNC LIVE</span>
        </div>
        <span className="text-data-sm text-on-surface-variant">CENTRAL DE INTELIGENCIA | SISTEMA OPERACIONAL</span>
      </div>
      <div className="flex items-center gap-6 text-data-sm text-on-surface-variant">
        <span>VOTOS: <span className="text-on-surface font-bold">6.7M</span></span>
        <span>ZONAS: <span className="text-on-surface font-bold">1,842</span></span>
        <span>LOCAIS: <span className="text-on-surface font-bold">187,895</span></span>
      </div>
    </header>
  );
}

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  const { location } = useRouterState();
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const { startTour, jaViuTour } = useProductTour();

  const isPublic = location.pathname === "/" || location.pathname.startsWith("/login");
  const isCleanLayout =
    isPublic ||
    location.pathname.startsWith("/onboarding") ||
    location.pathname.startsWith("/master") ||
    location.pathname.startsWith("/command") ||
    location.pathname.startsWith("/adm");

  useEffect(() => {
    if (!loading && !session && !isPublic) {
      void navigate({ to: "/login/", search: { redirect: location.pathname } as any });
    }
  }, [isPublic, loading, location.pathname, navigate, session]);

  useEffect(() => {
    if (session && location.pathname !== "/bolso/" && window.matchMedia("(max-width: 767px)").matches) {
      void navigate({ to: "/bolso/" });
    }
  }, [location.pathname, navigate, session]);

  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "robots");
      document.head.appendChild(meta);
    }
    if (location.pathname === "/") {
      meta.setAttribute("content", "index, follow");
    } else {
      meta.setAttribute("content", "noindex, nofollow");
    }
  }, [location.pathname]);

  // Auto-start tour para novos usuarios apos login
  useEffect(() => {
    if (!isCleanLayout && session && !jaViuTour()) {
      const timer = setTimeout(() => startTour(), 1500);
      return () => clearTimeout(timer);
    }
  }, [isCleanLayout, session]);

  if (!isPublic && (loading || !session)) {
    return (
      <div className="min-h-screen bg-[#050505] grid-overlay flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isCleanLayout) {
    return (
      <div className="min-h-screen bg-[#050505] grid-overlay">
        <Outlet />
      </div>
    );
  }

  if (location.pathname.startsWith("/bolso/")) {
    return <CampaignProvider><div className="min-h-screen bg-[#050505]"><Outlet /></div></CampaignProvider>;
  }

  return (
    <CampaignProvider>
      <div className="min-h-screen bg-[#050505] grid-overlay">
        <Sidebar />
        <TopBar />
        <main className="ml-64 mt-12">
          <TrialBanner />
          <div className="p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </CampaignProvider>
  );
}
