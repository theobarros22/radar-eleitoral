const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'app', 'src', 'routes', 'mapa', 'index.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add imports
content = content.replace(
  `import { useEspectro, type IdeologiaZona } from "~/hooks/useEspectro";`,
  `import { useEspectro, type IdeologiaZona } from "~/hooks/useEspectro";
import { useScoreSnapshots } from "~/hooks/useScoreSnapshots";
import { LeafletMap, type ViewMode } from "~/components/mapa/LeafletMap";
import { LocalPanel } from "~/components/mapa/LocalPanel";
import { NoticiaPanel } from "~/components/mapa/NoticiaPanel";
import { ZonaPanel } from "~/components/mapa/ZonaPanel";`
);

// 2. Remove Type definitions that we exported from LeafletMap
content = content.replace(/type ViewMode = "scores" \| "noticias" \| "espectro" \| "ambos";\n/, '');

// 3. Remove inline LeafletMap, LocalPanel, NoticiaPanel
// We look for function LeafletMap(...) to the end of NoticiaPanel
const leafIdx = content.indexOf('function LeafletMap({');
const mapPageIdx = content.indexOf('// ── Main Page ────────────────────────────────────────────────');
if (leafIdx > -1 && mapPageIdx > -1) {
  content = content.substring(0, leafIdx) + content.substring(mapPageIdx);
}

// 4. Update MapaPage hooks
content = content.replace(
  `const { locais, loading: loadingLocais } = useLocaisVotacao(campanha?.id ?? null, campanha?.sg_uf ?? null);`,
  `const { locais, loading: loadingLocais } = useLocaisVotacao(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const { snapshots, loading: loadingSnapshots } = useScoreSnapshots(campanha?.id ?? null, campanha?.sg_uf ?? null);`
);

content = content.replace(
  `const [selectedNoticiaId, setSelectedNoticiaId] = useState<string | null>(null);`,
  `const [selectedNoticiaId, setSelectedNoticiaId] = useState<string | null>(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);`
);

content = content.replace(
  `const [camadaAtiva, setCamadaAtiva] = useState<CamadaKey>("ioc");`,
  `const [camadaAtiva, setCamadaAtiva] = useState<any>("ioc");`
);

content = content.replace(
  `const [viewMode, setViewMode] = useState<ViewMode>("ambos");`,
  `const [viewMode, setViewMode] = useState<ViewMode | "scores_v1">("ambos" as any);`
);

// 5. Update handleSelectLocal/Noticia to also clear snapshot
content = content.replace(
  `function handleSelectLocal(id: string | number) {
    setSelectedLocalId(id);
    setSelectedNoticiaId(null);
  }`,
  `function handleSelectLocal(id: string | number) {
    setSelectedLocalId(id);
    setSelectedNoticiaId(null);
    setSelectedSnapshotId(null);
  }`
);

content = content.replace(
  `function handleSelectNoticia(id: string) {
    setSelectedNoticiaId(id);
    setSelectedLocalId(null);
  }`,
  `function handleSelectNoticia(id: string) {
    setSelectedNoticiaId(id);
    setSelectedLocalId(null);
    setSelectedSnapshotId(null);
  }`
);

// 6. Update loading check
content = content.replace(
  `if (loadingCampanha || loadingLocais || loadingNoticias) {`,
  `if (loadingCampanha || loadingLocais || loadingNoticias || loadingSnapshots) {`
);

// 7. Update LeafletMap props
content = content.replace(
  `<LeafletMap
          locais={filteredLocais}
          noticias={noticias}
          selectedLocal={selectedLocalId}
          selectedNoticia={selectedNoticiaId}
          onSelectLocal={handleSelectLocal}
          onSelectNoticia={handleSelectNoticia}
          camadaAtiva={camadaAtiva}`,
  `<LeafletMap
          locais={filteredLocais}
          noticias={noticias}
          snapshots={snapshots}
          selectedLocal={selectedLocalId}
          selectedNoticia={selectedNoticiaId}
          selectedSnapshot={selectedSnapshotId}
          onSelectLocal={handleSelectLocal}
          onSelectNoticia={handleSelectNoticia}
          onSelectSnapshot={setSelectedSnapshotId}
          camadaAtiva={camadaAtiva}`
);

// 8. Update toggle buttons
content = content.replace(
  `{(["scores", "noticias", "espectro", "ambos"] as ViewMode[]).map((m) => (`,
  `{(["scores", "scores_v1", "noticias", "espectro", "ambos"] as any[]).map((m) => (`
);
content = content.replace(
  `{m === "scores" ? "SCORES" : m === "noticias" ? "DORES" : m === "espectro" ? "ESPECTRO" : "AMBOS"}`,
  `{m === "scores" ? "MOTOR V0" : m === "scores_v1" ? "MOTOR V1" : m === "noticias" ? "DORES" : m === "espectro" ? "ESPECTRO" : "AMBOS"}`
);

// 9. Update Camada panel
content = content.replace(
  `{(viewMode === "scores" || viewMode === "ambos") && (`,
  `{(viewMode === "scores" || viewMode === "scores_v1" || viewMode === "ambos") && (`
);

content = content.replace(
  `<div className="border-t border-surface-border my-2" />
                </>
              )}

              {/* Tema filters */}`,
  `{viewMode === "scores_v1" && (
                    <>
                      <button
                        onClick={() => setCamadaAtiva("confianca" as any)}
                        className={\`flex items-center gap-2 text-xs w-full text-left px-2 py-1.5 transition-colors \${
                          camadaAtiva === "confianca" ? "text-on-surface bg-surface-high" : "text-on-surface-variant hover:text-on-surface"
                        }\`}
                      >
                        <div className="w-2.5 h-2.5" style={{ background: "#58FF3A" }} />
                        Confiança
                      </button>
                      <button
                        onClick={() => setCamadaAtiva("share_bloco" as any)}
                        className={\`flex items-center gap-2 text-xs w-full text-left px-2 py-1.5 transition-colors \${
                          camadaAtiva === "share_bloco" ? "text-on-surface bg-surface-high" : "text-on-surface-variant hover:text-on-surface"
                        }\`}
                      >
                        <div className="w-2.5 h-2.5" style={{ background: "#FFB800" }} />
                        Share Bloco
                      </button>
                    </>
                  )}
                  <div className="border-t border-surface-border my-2" />
                </>
              )}

              {/* Tema filters */}`
);

// 10. Update Sidebar logic
content = content.replace(
  `{selectedLocal ? "DETALHES DO LOCAL" : selectedNoticia ? "INTELIGÊNCIA LOCAL" : "RADAR DE DORES"}`,
  `{selectedLocal ? "DETALHES DO LOCAL" : selectedNoticia ? "INTELIGÊNCIA LOCAL" : selectedSnapshotId ? "INTELIGÊNCIA DA ZONA" : "RADAR DE DORES"}`
);

content = content.replace(
  `{!selectedLocal && !selectedNoticia && (`,
  `{!selectedLocal && !selectedNoticia && !selectedSnapshotId && (`
);

content = content.replace(
  `{(selectedLocal || selectedNoticia) && (
            <button
              onClick={() => { setSelectedLocalId(null); setSelectedNoticiaId(null); }}`,
  `{(selectedLocal || selectedNoticia || selectedSnapshotId) && (
            <button
              onClick={() => { setSelectedLocalId(null); setSelectedNoticiaId(null); setSelectedSnapshotId(null); }}`
);

content = content.replace(
  `) : selectedNoticia ? (
          <NoticiaPanel noticia={selectedNoticia} />
        ) : (`,
  `) : selectedNoticia ? (
          <NoticiaPanel noticia={selectedNoticia} />
        ) : selectedSnapshotId ? (
          <ZonaPanel snapshot={snapshots.find((s: any) => s.id === selectedSnapshotId)!} />
        ) : (`
);

fs.writeFileSync(filePath, content);
console.log('Transformation complete.');
