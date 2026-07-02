# GEMINI EDGE FUNCTIONS â€” PLANO TÃ‰CNICO
**Data:** 2026-06-13
**Status:** Arquitetura definida, pronto para implementaÃ§Ã£o

---

## ARQUITETURA

```
Frontend (anon key)
    â”‚
    â–¼
Supabase Edge Function (Deno)
    â”‚â”€â”€ valida auth (JWT)
    â”‚â”€â”€ valida campaign_id (RLS check)
    â”‚â”€â”€ aplica UF_LOCK (electoralScope)
    â”‚â”€â”€ monta prompt seguro
    â”‚â”€â”€ chama Gemini API (chave no Deno.env)
    â”‚â”€â”€ filtra resposta (compliance)
    â”‚â”€â”€ salva resultado no Supabase
    â”‚â”€â”€ registra audit_log
    â”‚
    â–¼
Retorna JSON estruturado para frontend
```

**Chaves no backend (Deno.env):**
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`

**Chaves no frontend:** NENHUMA chave sensÃ­vel.

---

## FUNÃ‡ÃƒO 1: generate-narrative

**Endpoint:** `POST /functions/v1/generate-narrative`

**Input:**
```json
{
  "campanha_id": "uuid",
  "tipo": "legenda_instagram | roteiro_reels | teleprompter | discurso_rua | discurso_comicio | texto_trafego | whatsapp_lideranca | nota_oficial | carrossel",
  "tema": "saude | educacao | seguranca | ...",
  "tom": "tecnico | conciliador | firme_defensivo | institucional | empatico",
  "territorio": "NiterÃ³i",
  "contexto_adicional": "texto livre opcional",
  "salvar_biblioteca": true
}
```

**Prompt base:**
```
VocÃª Ã© um estrategista de comunicaÃ§Ã£o polÃ­tica.
Gere conteÃºdo para o candidato {nome_candidato} ({cargo}, {partido} â€” {uf}).

REGRAS OBRIGATÃ“RIAS:
- NÃƒO prometer vitÃ³ria ou resultado certo
- NÃƒO atacar adversÃ¡rios com linguagem pessoal
- NÃƒO gerar fake news ou informaÃ§Ã£o nÃ£o verificada
- NÃƒO usar linguagem de manipulaÃ§Ã£o eleitoral
- NÃƒO fazer disparos em massa ou microsegmentaÃ§Ã£o sensÃ­vel
- USAR apenas dados pÃºblicos e agregados
- Tom: {tom}
- Tema: {tema}
- TerritÃ³rio: {territorio}
- Formato: {tipo}

CONTEXTO TERRITORIAL (dados reais):
{inteligencia_territorial resumida}

Gere o conteÃºdo e classifique:
- risco_politico (0-10)
- risco_juridico (0-10)
- risco_comunicacional (0-10)
- se risco > 7 em qualquer dimensÃ£o: recomendar validaÃ§Ã£o no Sinal Verde
```

**Output:**
```json
{
  "conteudo": "texto gerado",
  "tipo": "legenda_instagram",
  "tom": "empatico",
  "tema": "saude",
  "risco_politico": 2,
  "risco_juridico": 1,
  "risco_comunicacional": 3,
  "recomenda_sinal_verde": false,
  "tags": ["saude", "niteroi", "ubs"],
  "narrative_id": "uuid (se salvo)"
}
```

**ValidaÃ§Ãµes:**
1. JWT vÃ¡lido â†’ extrair user_id
2. user_has_campaign_access(campanha_id) â†’ 403 se false
3. UF_LOCK: se tema inclui territÃ³rio, validar escopo
4. Rate limit: max 20 requests/hora por campanha

**Fallback:** Se Gemini falhar, retornar `{ error: "ia_indisponivel", fallback: true }` com conteÃºdo template genÃ©rico.

---

## FUNÃ‡ÃƒO 2: generate-crisis-response

**Endpoint:** `POST /functions/v1/generate-crisis-response`

**Input:**
```json
{
  "campanha_id": "uuid",
  "crisis_alert_id": "uuid",
  "descricao_crise": "texto",
  "tom": "tecnico | conciliador | firme_defensivo | institucional | empatico",
  "canal_resposta": "nota_oficial | instagram | whatsapp | entrevista"
}
```

**Prompt base:**
```
VocÃª Ã© um consultor de gestÃ£o de crises polÃ­ticas.
O candidato {nome_candidato} ({cargo}, {partido} â€” {uf}) enfrenta a seguinte situaÃ§Ã£o:

CRISE: {descricao_crise}

REGRAS:
- Tom NÃƒO pode ser "combativo" (removido do sistema)
- NÃƒO negar fatos comprovados
- NÃƒO atacar jornalistas ou veÃ­culos de imprensa
- NÃƒO fazer promessas que nÃ£o possa cumprir
- Resposta deve ser PROPORCIONAL Ã  gravidade
- Se risco jurÃ­dico > 7: recomendar consulta com advogado eleitoral

Gere resposta no tom {tom} para o canal {canal_resposta}.
Classifique riscos e urgÃªncia.
```

**Output:**
```json
{
  "resposta": "texto",
  "tom": "institucional",
  "urgencia": 8,
  "risco_politico": 5,
  "risco_juridico": 7,
  "risco_comunicacional": 4,
  "recomenda_sinal_verde": true,
  "recomenda_advogado": true,
  "pontos_chave": ["transparÃªncia", "dados oficiais", "compromisso pÃºblico"],
  "crisis_response_id": "uuid"
}
```

**ValidaÃ§Ãµes:** Mesmas da FunÃ§Ã£o 1 + verificar que crisis_alert_id pertence Ã  campanha.

---

## FUNÃ‡ÃƒO 3: generate-strategic-base

**Endpoint:** `POST /functions/v1/generate-strategic-base`

**Trigger:** Chamada ao concluir onboarding.

**Input:**
```json
{
  "campanha_id": "uuid"
}
```

**Processo:**
1. Buscar dados da campanha (cargo, UF, municÃ­pio base, concorrentes)
2. Buscar inteligÃªncia territorial disponÃ­vel
3. Buscar scores territoriais se existirem
4. Gerar via Gemini:
   - DNA inicial do candidato
   - Temas fortes (top 3)
   - Temas a evitar
   - Riscos iniciais
   - TerritÃ³rios prioritÃ¡rios
   - Plano de 7 dias

**Output:**
```json
{
  "dna": {
    "arquetipo": "Construtor Local",
    "temas_principais": ["saude", "educacao", "seguranca"],
    "temas_secundarios": ["transporte"],
    "tom_sugerido": "empatico",
    "espectro": "centro-esquerda",
    "riscos_imagem": ["pouca experiÃªncia legislativa"],
    "oportunidades": ["forte presenÃ§a digital", "conhecimento local"]
  },
  "territorios_prioritarios": [
    { "municipio": "NiterÃ³i", "score": 85, "relacao": "base_eleitoral" },
    { "municipio": "SÃ£o GonÃ§alo", "score": 72, "relacao": "expansao" }
  ],
  "plano_7_dias": [
    { "dia": 1, "acao": "Mapear lideranÃ§as em NiterÃ³i Centro", "tipo": "campo" },
    { "dia": 2, "acao": "Criar conteÃºdo sobre saÃºde pÃºblica local", "tipo": "digital" }
  ],
  "candidato_perfil_id": "uuid",
  "recomendacoes_ids": ["uuid1", "uuid2"]
}
```

---

## FUNÃ‡ÃƒO 4: classify-risk

**Endpoint:** `POST /functions/v1/classify-risk`

**Input:**
```json
{
  "campanha_id": "uuid",
  "conteudo": "texto a ser classificado",
  "tipo": "narrativa | resposta_crise | post | discurso"
}
```

**Output:**
```json
{
  "risco_politico": 3,
  "risco_juridico": 2,
  "risco_comunicacional": 4,
  "risco_reputacional": 2,
  "classificacao_geral": "baixo",
  "alertas": ["menÃ§Ã£o a adversÃ¡rio pode ser interpretada como ataque"],
  "recomenda_sinal_verde": false,
  "recomenda_revisao_juridica": false
}
```

**Uso:** Pode ser chamada antes de publicar qualquer conteÃºdo.

---

## FUNÃ‡ÃƒO 5: explain-recommendation

**Endpoint:** `POST /functions/v1/explain-recommendation`

**Input:**
```json
{
  "campanha_id": "uuid",
  "recomendacao_id": "uuid",
  "formato": "executivo | detalhado | campo"
}
```

**Output:**
```json
{
  "explicacao": "texto explicativo adaptado ao perfil",
  "dados_usados": ["scores de NiterÃ³i", "inteligÃªncia territorial 7 dias"],
  "confianca": 0.82,
  "fontes": ["Google News", "TSE 2024"],
  "proximos_passos": ["validar em campo", "agendar reuniÃ£o com lideranÃ§as"]
}
```

---

## SEGURANÃ‡A â€” REGRAS DE TODOS OS PROMPTS

Nenhuma Edge Function pode gerar conteÃºdo que:
- Garanta vitÃ³ria ou resultado eleitoral
- Contenha fake news ou desinformaÃ§Ã£o
- Ataque adversÃ¡rios com linguagem pessoal
- Sugira disparo em massa
- Use microsegmentaÃ§Ã£o com dados pessoais sensÃ­veis
- Promova manipulaÃ§Ã£o eleitoral
- Use tom "combativo" (removido do sistema)

Se o Gemini retornar conteÃºdo que viole essas regras, a Edge Function deve:
1. NÃ£o retornar o conteÃºdo ao frontend
2. Registrar no audit_log com flag `compliance_violation`
3. Retornar erro: `{ error: "conteudo_bloqueado", motivo: "violaÃ§Ã£o de compliance" }`

---

## RATE LIMITING

| FunÃ§Ã£o | Limite por campanha |
|--------|-------------------|
| generate-narrative | 20/hora |
| generate-crisis-response | 10/hora |
| generate-strategic-base | 3/dia |
| classify-risk | 50/hora |
| explain-recommendation | 30/hora |

---

## IMPLEMENTAÃ‡ÃƒO â€” TEMPLATE BASE

Todas as Edge Functions seguem este template:

```typescript
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("NÃ£o autorizado");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) throw new Error("UsuÃ¡rio nÃ£o autenticado");

    // 2. Parse input
    const body = await req.json();
    const { campanha_id } = body;

    // 3. Verificar acesso Ã  campanha
    const { data: campanha, error: campErr } = await supabaseUser
      .from("campanhas")
      .select("*")
      .eq("id", campanha_id)
      .single();

    if (campErr || !campanha) {
      return new Response(
        JSON.stringify({ error: "Campanha nÃ£o encontrada ou sem permissÃ£o" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. UF_LOCK check (importar lÃ³gica de electoralScope)
    // ...

    // 5. Montar prompt
    // ...

    // 6. Chamar Gemini
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const geminiRes = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.7,
        },
      }),
    });

    const geminiData = await geminiRes.json();
    const text = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
    const result = JSON.parse(text);

    // 7. Salvar resultado
    // ...

    // 8. Audit log
    await supabaseAdmin.from("audit_logs").insert({
      user_id: user.id,
      campanha_id,
      acao: "generate_narrative",
      dados_novos: { tipo: body.tipo, tema: body.tema },
    });

    // 9. Retornar
    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

---

## PRÃ“XIMOS PASSOS

1. Criar diretÃ³rios em `supabase/functions/` para cada funÃ§Ã£o
2. Implementar generate-narrative primeiro (mais usado)
3. Implementar generate-crisis-response
4. Implementar generate-strategic-base (onboarding)
5. Testar com Supabase CLI local
6. Deploy via `supabase functions deploy`
7. Configurar secrets: `supabase secrets set GEMINI_API_KEY=<configurar-no-supabase-secrets>`

