# RELATÓRIO ANTIGRAVITY — FRENTE FRONTEND (A-123)

Este relatório consolida a execução das tarefas A-1, A-2, A-4, A-5 e A-3 solicitadas no dispatch `DISPATCH_ANTIGRAVITY_A123.md`.

---

## 📋 Resumo das Tarefas Executadas

### A-1: Otimização do LiveClock (LiveClock congelava o renderer)
- **Problema**: O componente `LiveClock` usava `useState` e disparava renderizações a cada 100ms ou 1s na árvore inteira de rotas pesadas.
- **Fix**: Refatorado para usar `useRef` e manipular diretamente a propriedade `.innerText` do elemento no DOM dentro do `useEffect`.
- **Arquivos modificados**:
  - [candidato/index.tsx](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/routes/analise/candidato/index.tsx)
  - [config/index.tsx](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/routes/config/index.tsx)
  - [diretor-midia/index.tsx](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/routes/diretor-midia/index.tsx)

### A-2: PIB R$ 0,00 / IRPF "NÃO CONECTADO" no Dashboard
- **Problema**: `useSocioeconomico.ts` usava `createServerClient` localmente com token inexistente/inicialmente nulo, gerando chamadas anônimas barradas pela policy M-059 da tabela `municipios_correspondencia`.
- **Fix**: Substituído o cliente anônimo pelo cliente global autenticado `supabase`, que herda nativamente a sessão logada do usuário.
- **Arquivo modificado**:
  - [useSocioeconomico.ts](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/hooks/useSocioeconomico.ts)

### A-4: Nome do município no ranking — "Município 59056"
- **Problema**: A correspondência de nomes buscava `nm_municipio` em `campanha_territorios` (coluna inexistente) e em `ibge_municipios` (chaveada por IBGE, enquanto os scores usam código TSE).
- **Fix**: Adicionada consulta autenticada à tabela `municipios_correspondencia` para converter códigos TSE (`cd_municipio_tse`) em nomes oficiais (`nm_municipio`) e códigos IBGE correspondentes.
- **Arquivo modificado**:
  - [useTerritoriosReais.ts](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/hooks/useTerritoriosReais.ts)

### A-5: Ranking limitando em 100 de 183 territórios
- **Problema**: A listagem de territórios limitava a busca em 100 registros, cortando 83 territórios (incluindo as zonas "OBSERVAR" no fundo da lista).
- **Fix**: Aumentado o limitador para `250` na chamada do hook.
- **Arquivos modificados**:
  - [ranking/index.tsx](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/routes/ranking/index.tsx)
  - [diagnostico/index.tsx](file:///c:/Users/Theo%20Barros/Claude/Projects/RADAR%20ELEITORAL/app/src/routes/diagnostico/index.tsx)

---

## 🔍 Diffs das Modificações

### 1. LiveClock (Exemplo de refatoração no Candidato)
```diff
-import { useState, useEffect, useMemo } from "react";
+import { useState, useEffect, useMemo, useRef } from "react";

 function LiveClock() {
-  const [time, setTime] = useState("");
+  const spanRef = useRef<HTMLSpanElement>(null);
   useEffect(() => {
     const tick = () => {
+      if (!spanRef.current) return;
       const now = new Date();
       const randomMs = String(Math.floor(Math.random() * 99)).padStart(2, "0");
-      setTime(
-        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}:${randomMs}`
-      );
+      spanRef.current.innerText = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}:${randomMs}`;
     };
     tick();
     const id = setInterval(tick, 100);
     return () => clearInterval(id);
   }, []);
-  return <span className="font-mono text-primary">{time}</span>;
+  return <span ref={spanRef} className="font-mono text-primary"></span>;
 }
```

### 2. useSocioeconomico
```diff
-import { createServerClient } from "~/lib/supabase";
+import { supabase } from "~/lib/supabase";

       try {
-        const userClient = createServerClient(session?.access_token);
+        const userClient = supabase;
```

### 3. useTerritoriosReais (Mapeamento TSE -> Nome e TSE -> IBGE -> População)
```diff
@@ -149,7 +149,7 @@
-      const [scoresResult, campaignTerritoriesResult, ibgeResult, issuesResult, recommendationsResult] =
+      const [scoresResult, campaignTerritoriesResult, ibgeResult, issuesResult, recommendationsResult, correspondenceResult] =
         await Promise.all([
           client
             .from("scores_territoriais")
@@ -165,6 +165,10 @@
             .select("*")
             .eq("campanha_id", campanha.id)
             .order("created_at", { ascending: false }),
+          client
+            .from("municipios_correspondencia")
+            .select("cd_municipio_tse, cd_municipio_ibge, nm_municipio")
+            .eq("sg_uf", campanha.sg_uf),
         ]);

       if (scoresResult.error) throw scoresResult.error;
@@ -172,15 +172,27 @@
       const municipalities = ibgeResult.data ?? [];
       const issues = issuesResult.data ?? [];
       const recommendations = recommendationsResult.data ?? [];
+      const correspondences = correspondenceResult?.data ?? [];

       const names = new Map<string, string>();
       const populations = new Map<string, number>();
-      campaignTerritories.forEach((row: any) => {
-        names.set(String(row.cd_municipio), row.nm_municipio);
-      });
+      const tseToIbge = new Map<string, string>();
+
+      // Populate names and TSE-IBGE mapping using municipios_correspondencia (authoritative)
+      correspondences.forEach((row: any) => {
+        const tse = row.cd_municipio_tse ? String(row.cd_municipio_tse) : null;
+        const ibge = row.cd_municipio_ibge ? String(row.cd_municipio_ibge) : null;
+        if (tse && row.nm_municipio) {
+          names.set(tse, row.nm_municipio);
+        }
+        if (tse && ibge) {
+          tseToIbge.set(tse, ibge);
+        }
+      });
+
+      // Maintain legacy population mapping using IBGE code
       municipalities.forEach((row: any) => {
-        const code = String(row.cd_municipio ?? row.cd_municipio_ibge ?? row.id);
-        if (row.nm_municipio) names.set(code, row.nm_municipio);
+        const code = String(row.cd_municipio_ibge ?? row.cd_municipio ?? row.id);
         const population = numberValue(row.populacao ?? row.populacao_estimada, 0);
         if (population) populations.set(code, population);
       });
@@ -227,7 +227,13 @@
         const level = priorityLevel(priority);
         const declaredSource = String(explanation.fonte ?? explanation.source ?? "").toLowerCase();
         const hasVerifiedTse = declaredSource.includes("tse") && !declaredSource.includes("proxy");
-        const sources = sourceList(hasVerifiedTse, populations.has(code), localIssues.length > 0);
+
+        // Population checks via mapped IBGE code
+        const ibgeCode = tseToIbge.get(code);
+        const hasPopulation = ibgeCode ? populations.has(ibgeCode) : false;
+        const popValue = ibgeCode ? (populations.get(ibgeCode) ?? null) : null;
+
+        const sources = sourceList(hasVerifiedTse, hasPopulation, localIssues.length > 0);
         const confidence = calcConfidenceScore({
           sourceCount: sources.length,
           dataRecency: localIssues.length ? 85 : 65,
@@ -234,5 +234,5 @@
           sourceConsistency: 75,
-          coverageCompleteness: populations.has(code) ? 80 : 55,
+          coverageCompleteness: hasPopulation ? 80 : 55,
           hasRealData: hasVerifiedTse,
         });
@@ -256,7 +256,7 @@
           classification: String(row.classificacao ?? "observar").toUpperCase(),
           votes: hasVerifiedTse ? numberValue(explanation.votos_total) : 0,
           voters: hasVerifiedTse ? numberValue(explanation.total_eleitores) : 0,
-          population: populations.get(code) ?? null,
+          population: popValue,
```

### 4. ranking/index.tsx e diagnostico/index.tsx (Aumento do limite)
```diff
 function RankingPage() {
-  const { territorios, loading, error } = useTerritoriosReais(100);
+  const { territorios, loading, error } = useTerritoriosReais(250);
```
```diff
 function EmptyState({ children }: { children: string }) {
 function DiagnosticoPage() {
-  const { territorios, loading, error } = useTerritoriosReais(100);
+  const { territorios, loading, error } = useTerritoriosReais(250);
```

---

## 🛠️ Validação e Compilação
1. **Typechecking (`npx tsc --noEmit`)**: Sucesso (nenhum erro gerado).
2. **Build (`npm run build`)**: Sucesso (empacotamento de produção gerado localmente em 4.96s).

---

## 🚀 Deploy de Produção
- **Comando**: `vercel --prod --yes` executado com sucesso a partir da raiz do repositório.
- **Domínio de produção**: `https://radareleitoral.ia.br`
- **URL do deployment**: `https://radar-eleitoral-2welox1z7-theobarros22s-projects.vercel.app`
