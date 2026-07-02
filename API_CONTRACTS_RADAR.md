# RADAR ELEITORAL — CONTRATOS DE API
**Data:** 2026-06-13
**Uso:** Frontend consome estes contratos via hooks React ou Edge Functions

---

## CONVENÇÕES

- **Hooks:** Queries diretas ao Supabase via anon key (RLS protege)
- **Edge Functions:** Operações que precisam de service_role ou Gemini
- **Fallback:** Todo hook deve ter fallback mock para demo
- **UF_LOCK:** Toda query que envolve território aplica `buildScopeFilter(campaign)`

---

## 1. WAR ROOM (`/warroom`)

**Hook:** `useWarRoom(campanhaId)`

**Output:**
```json
{
  "campanha": { "id", "nome_candidato", "cargo", "sg_uf", "sg_partido" },
  "alertas": [
    { "hora": "14:32", "tipo": "ATAQUE_NARRATIVA", "desc": "...", "urgencia": 8 }
  ],
  "timeline": [
    { "tipo": "evento|crise|rotina", "hora": "14:45", "titulo": "...", "desc": "..." }
  ],
  "resumo_municipio": { "total_zonas", "total_secoes", "total_votos" },
  "scores_top5": [
    { "municipio": "Niterói", "score": 92, "classificacao": "OURO" }
  ],
  "presenca_digital": {
    "instagram": 2, "facebook": 2, "tiktok": 1, "youtube": 1, "sites": 2
  },
  "meta_eleitoral": { "meta_total": 261000, "votos_atuais": 34450, "pct": 13.2 }
}
```

**Fallback:** Dados hardcoded atuais (ALERTAS, RELATOS, TIMELINE)

---

## 2. DASHBOARD (`/dashboard`)

**Hook:** `useDashboard(campanhaId)`

**Output:**
```json
{
  "kpis": {
    "sinais_captados": 33,
    "alertas_negativos": 12,
    "oportunidades": 8,
    "urgencia_media": 6.2
  },
  "acoes": [
    { "prioridade": 1, "tipo": "conteudo", "titulo": "...", "tema": "saude", "territorio": "Niterói" }
  ],
  "narrativas_top": [
    { "tema": "saude", "pct": 35, "cor": "#EF4444" }
  ],
  "alertas_criticos": [
    { "titulo": "...", "urgencia": 9, "sentimento": "negativo", "bairro": "Icaraí" }
  ],
  "feed": [
    { "titulo": "...", "tema": "saude", "sentimento": "negativo", "urgencia": 9, "bairro": "...", "fonte": "..." }
  ],
  "sentimento_geral": { "positivo": 30, "negativo": 45, "neutro": 25 },
  "fontes_ativas": ["Google News", "G1 RJ"],
  "dores_por_tema": { "saude": 35, "saneamento": 22, "seguranca": 18 }
}
```

**Fonte:** Query `inteligencia_territorial` + computed stats
**Já implementado:** Sim (dashboard/index.tsx)

---

## 3. MAPA (`/mapa`)

**Hook:** `useMapaData(campanhaId, sgUf)`

**Output:**
```json
{
  "locais_votacao": [
    { "id", "nome", "bairro", "lat", "lng", "eleitores", "ioc", "iat", "cvp", "risco", "score", "classificacao" }
  ],
  "noticias": [
    { "id", "titulo", "tema", "sentimento", "urgencia", "lat", "lng", "bairro", "municipio" }
  ],
  "heatmap_data": [
    { "lat", "lng", "weight" }
  ],
  "bounds": { "north", "south", "east", "west" }
}
```

**Hooks existentes:** `useLocaisVotacao` + `useInteligencia`
**Já implementado:** Sim (mapa/index.tsx)

---

## 4. DNA DO CANDIDATO (`/analise/candidato`)

**Hook:** `useCandidatoDNA(campanhaId)`

**Output:**
```json
{
  "arquetipo": "Construtor Local",
  "temas_principais": ["saude", "educacao", "saneamento"],
  "temas_secundarios": ["transporte"],
  "tom_comunicacao": "empatico",
  "forca_narrativa": 0.72,
  "espectro_ideologico": "centro-esquerda",
  "riscos_imagem": ["pouca experiência legislativa"],
  "oportunidades": ["forte presença digital"],
  "publico_ideal": { "faixa_etaria": "25-54", "genero": "equilibrado" },
  "resumo_executivo": "..."
}
```

**Fonte:** `candidato_perfil` table
**Edge Function para gerar:** `generate-strategic-base`

---

## 5. RANKING (`/ranking`)

**Hook:** `useRanking(campanhaId)`

**Output:**
```json
{
  "territorios": [
    {
      "pos": 1, "municipio": "Niterói", "cd_municipio": 3302403,
      "ioc": 88, "iat": 82, "cvp": 3.20, "risco": 12,
      "score": 92, "classificacao": "OURO",
      "relacao": "base_eleitoral",
      "meta_votos": 45000, "votos_atuais": 12000,
      "trend": "up"
    }
  ],
  "total_territorios": 12,
  "media_score": 58.2,
  "ouro": 3, "prata": 3, "bronze": 2, "observar": 4
}
```

**Fonte:** `scores_territoriais` + `campanha_territorios`
**Filtro UF_LOCK:** `buildScopeFilter(campaign)` aplicado na query

---

## 6. MATCH TERRITORIAL (`/match`)

**Hook:** `useMatch(campanhaId, territorioA_id, territorioB_id)`

**Output:**
```json
{
  "territorio_a": {
    "nome": "Niterói", "score": 92, "classificacao": "OURO",
    "metricas": { "ioc": 88, "iat": 82, "cvp": 3.20, "risco": 12, "concorrencia": 25 },
    "perfil_demografico": { "faixa_predominante": "25-44", "genero": "52% F / 48% M" },
    "top_partidos": [{ "sigla": "PSD", "pct": 22 }]
  },
  "territorio_b": { ... },
  "comparacao": {
    "vantagem": "territorio_a",
    "diferenca_score": 44,
    "recomendacao": "Priorizar território A para consolidação"
  }
}
```

---

## 7. CENTRAL DE NARRATIVAS (`/narrativas`)

**Edge Function:** `generate-narrative`

**Input:**
```json
{
  "campanha_id": "uuid",
  "tipo": "legenda_instagram",
  "tema": "saude",
  "tom": "empatico",
  "territorio": "Niterói",
  "contexto_adicional": "UBS Icaraí com 40% dos médicos"
}
```

**Output:**
```json
{
  "conteudo": "texto gerado",
  "risco_politico": 2,
  "risco_juridico": 1,
  "risco_comunicacional": 3,
  "recomenda_sinal_verde": false,
  "narrative_id": "uuid"
}
```

**Formatos:** legenda_instagram, roteiro_reels, teleprompter, discurso_rua, discurso_comicio, texto_trafego, whatsapp_lideranca, resposta_crise, nota_oficial, carrossel

---

## 8. SALA DE CRISE (`/crise`)

**Hook:** `useCriseAlerts(campanhaId)`
**Edge Function:** `generate-crisis-response`

**Alerts output:**
```json
{
  "alertas": [
    {
      "id": "uuid", "titulo": "...", "urgencia": 9,
      "risco_politico": 7, "risco_juridico": 5,
      "status": "aberto", "created_at": "..."
    }
  ],
  "total_abertos": 3,
  "max_urgencia": 9
}
```

**Response input:**
```json
{
  "campanha_id": "uuid",
  "crisis_alert_id": "uuid",
  "descricao_crise": "...",
  "tom": "institucional"
}
```

**Tons permitidos:** tecnico, conciliador, firme_defensivo, institucional, empatico
**Tom BLOQUEADO:** combativo

---

## 9. MONITORAMENTO (`/monitoramento`)

**Hook:** `useMonitoramento(campanhaId)`

**Output:**
```json
{
  "mencoes": [
    {
      "id": "uuid", "titulo": "...", "fonte": "G1",
      "sentimento": "negativo", "risco_reputacional": 6,
      "coletado_em": "2026-06-13T14:30:00Z"
    }
  ],
  "termos_monitorados": [
    { "termo": "Rafael Mendes", "tipo": "candidato", "mencoes_total": 15 }
  ],
  "resumo": {
    "total_mencoes": 45,
    "positivas": 12, "neutras": 20, "negativas": 10, "criticas": 3,
    "tendencia": "estavel"
  },
  "ultima_coleta": "2026-06-13T14:00:00Z",
  "proxima_coleta": "2026-06-13T15:00:00Z"
}
```

---

## 10. BIBLIOTECA (`/biblioteca`)

**Hook:** `useBiblioteca(campanhaId, filtros)`

**Filtros:**
```json
{
  "busca": "texto livre",
  "tipo": "legenda_instagram",
  "tema": "saude",
  "compliance_status": "aprovado",
  "data_inicio": "2026-06-01",
  "data_fim": "2026-06-13"
}
```

**Output:**
```json
{
  "assets": [
    {
      "id": "uuid", "titulo": "Post UBS Icaraí",
      "tipo": "legenda_instagram", "tema": "saude",
      "territorio": "Niterói", "compliance_status": "aprovado",
      "tags": ["saude", "niteroi"], "origem": "narrativas",
      "created_at": "2026-06-12"
    }
  ],
  "total": 25,
  "por_tipo": { "legenda_instagram": 8, "nota_oficial": 5, "roteiro_reels": 4 },
  "por_compliance": { "aprovado": 15, "atencao": 5, "aguardando": 3, "risco": 2 }
}
```

---

## 11. RELATÓRIOS (`/relatorios`)

**Hook:** `useRelatorios(campanhaId)`

**Output:**
```json
{
  "relatorio": {
    "campanha": { ... },
    "periodo": { "inicio": "2026-06-01", "fim": "2026-06-13" },
    "kpis": { ... },
    "territorios": [ ... ],
    "narrativas_geradas": 25,
    "crises": [ ... ],
    "mencoes_reputacao": { ... },
    "compliance": { "aprovados": 15, "pendentes": 3 },
    "recomendacoes": [ ... ]
  }
}
```

**CSS:** `@media print` para layout limpo
**Botão:** "Imprimir / Exportar PDF"

---

## 12. COMPLIANCE / SINAL VERDE

**Ver:** SINAL_VERDE_INTEGRATION_CONTRACT.md

**Hook:** `useCompliance(campanhaId)`

**Output:**
```json
{
  "reviews": [
    {
      "id": "uuid", "tipo_conteudo": "legenda_instagram",
      "status": "aprovado", "score_compliance": 87,
      "created_at": "2026-06-12"
    }
  ],
  "stats": {
    "total": 20, "aprovados": 15, "pendentes": 3, "risco": 2,
    "taxa_aprovacao": 75
  }
}
```

---

## ERROS PADRÃO

Todas as respostas de erro seguem:

```json
{
  "error": "codigo_erro",
  "message": "Descrição legível",
  "details": {} // opcional
}
```

| Código | HTTP | Significado |
|--------|------|-------------|
| `unauthorized` | 401 | Token ausente ou expirado |
| `forbidden` | 403 | Sem acesso à campanha |
| `escopo_violado` | 400 | Território fora do UF_LOCK |
| `tom_bloqueado` | 400 | Tom "combativo" não permitido |
| `rate_limited` | 429 | Limite de requests excedido |
| `ia_indisponivel` | 503 | Gemini fora do ar |
| `not_found` | 404 | Recurso não encontrado |
