# SINAL VERDE — CONTRATO DE INTEGRAÇÃO
**Data:** 2026-06-13
**Status:** Contrato definido, pronto para implementação

---

## FLUXO

```
Radar Eleitoral                          Sinal Verde
─────────────                          ───────────
Gera narrativa/roteiro/criativo
        │
Usuário clica "Enviar para Sinal Verde"
        │
        ├──── POST /api/compliance/review ────►  Recebe conteúdo
        │                                        Analisa riscos
        │                                        Classifica
        │◄─── Response JSON ──────────────────  Retorna parecer
        │
Salva status na biblioteca
Atualiza relatório
Registra audit_log
```

---

## PAYLOAD ENVIADO (Radar → Sinal Verde)

**Endpoint:** `POST {SINAL_VERDE_URL}/api/compliance/review`

```json
{
  "source": "radar_eleitoral",
  "source_version": "1.0",
  "campanha_id": "uuid",
  "asset_id": "uuid",
  "tipo_conteudo": "narrativa | roteiro_reels | legenda_instagram | teleprompter | discurso_rua | discurso_comicio | texto_trafego | whatsapp_lideranca | resposta_crise | nota_oficial | carrossel",
  "conteudo": "texto completo do conteúdo a ser validado",
  "metadata": {
    "candidato": "Nome do Candidato",
    "cargo": "deputado_federal",
    "partido": "SOLIDARIEDADE",
    "uf": "RJ",
    "tema": "saude",
    "territorio": "Niterói",
    "tom": "empatico",
    "modelo_ia": "gemini-2.5-flash",
    "risco_pre_classificado": {
      "politico": 3,
      "juridico": 2,
      "comunicacional": 4
    }
  },
  "urgencia": "normal | urgente | critico",
  "callback_url": "https://oshiovjmopuyrxzborli.supabase.co/functions/v1/sinal-verde-callback",
  "timestamp": "2026-06-13T14:30:00Z"
}
```

---

## PAYLOAD RETORNADO (Sinal Verde → Radar)

### Resposta síncrona (< 30s):

```json
{
  "review_id": "uuid",
  "status": "aprovado | atencao | risco | ajustar_antes_de_publicar | nao_recomendado",
  "resultado": {
    "risco_eleitoral": 2,
    "risco_juridico": 1,
    "risco_comunicacional": 3,
    "risco_reputacional": 2,
    "classificacao_geral": "baixo | medio | alto | critico",
    "score_compliance": 87
  },
  "alertas": [
    {
      "tipo": "linguagem",
      "severidade": "baixa",
      "descricao": "Expressão 'garantimos' pode ser interpretada como promessa de resultado",
      "sugestao": "Substituir por 'nosso compromisso é trabalhar para'"
    }
  ],
  "recomendacoes": [
    "Revisar parágrafo 2: tom pode ser interpretado como agressivo",
    "Adicionar fonte dos dados citados sobre saúde pública"
  ],
  "legislacao_aplicavel": [
    "Lei 9.504/1997 Art. 37 — Propaganda eleitoral",
    "Resolução TSE 23.610/2019 — Propaganda na internet"
  ],
  "pode_publicar": true,
  "requer_ajuste": false,
  "requer_revisao_juridica": false,
  "revisado_por": "sinal_verde_ia_v2",
  "timestamp": "2026-06-13T14:30:05Z"
}
```

### Callback assíncrono (para análises complexas):

```json
{
  "review_id": "uuid",
  "asset_id": "uuid",
  "campanha_id": "uuid",
  "status": "aprovado",
  "resultado": { ... },
  "timestamp": "2026-06-13T14:35:00Z"
}
```

---

## STATUS POSSÍVEIS

| Status | Significado | Ação no Radar |
|--------|-------------|---------------|
| `aguardando_validacao` | Enviado, ainda sem resposta | Badge amarelo "Em análise" |
| `aprovado` | Pode publicar sem alterações | Badge verde "Aprovado" |
| `atencao` | Pode publicar com cautela | Badge amarelo "Atenção" |
| `risco` | Riscos identificados, publicar com ressalvas | Badge laranja "Risco" |
| `ajustar_antes_de_publicar` | Precisa de alterações antes de publicar | Badge vermelho "Ajustar" |
| `nao_recomendado` | Não deve ser publicado | Badge vermelho "Bloqueado" |

---

## ERROS POSSÍVEIS

```json
// 401 — Não autorizado
{ "error": "unauthorized", "message": "Token inválido ou expirado" }

// 400 — Payload inválido
{ "error": "invalid_payload", "message": "Campo 'conteudo' é obrigatório", "field": "conteudo" }

// 429 — Rate limit
{ "error": "rate_limited", "message": "Máximo 50 reviews por hora", "retry_after": 120 }

// 503 — Serviço indisponível
{ "error": "service_unavailable", "message": "Sinal Verde temporariamente indisponível" }
```

---

## FALLBACK MOCKADO (para demo)

Enquanto a integração real não estiver pronta, o Radar deve ter um mock local:

```typescript
async function mockSinalVerde(conteudo: string, riscos: any) {
  // Simular delay de processamento
  await new Promise(r => setTimeout(r, 1500));

  const riscoMax = Math.max(
    riscos.politico ?? 0,
    riscos.juridico ?? 0,
    riscos.comunicacional ?? 0
  );

  let status: string;
  if (riscoMax <= 3) status = "aprovado";
  else if (riscoMax <= 5) status = "atencao";
  else if (riscoMax <= 7) status = "risco";
  else if (riscoMax <= 8) status = "ajustar_antes_de_publicar";
  else status = "nao_recomendado";

  return {
    review_id: crypto.randomUUID(),
    status,
    resultado: {
      risco_eleitoral: riscos.politico ?? 0,
      risco_juridico: riscos.juridico ?? 0,
      risco_comunicacional: riscos.comunicacional ?? 0,
      classificacao_geral: riscoMax <= 3 ? "baixo" : riscoMax <= 6 ? "medio" : "alto",
      score_compliance: Math.max(0, 100 - riscoMax * 10),
    },
    alertas: [],
    recomendacoes: riscoMax > 5
      ? ["Recomenda-se revisão por advogado eleitoral antes da publicação"]
      : [],
    pode_publicar: riscoMax <= 7,
    requer_ajuste: riscoMax > 7,
    revisado_por: "sinal_verde_mock_v1",
    _mock: true,
  };
}
```

---

## LOGS

Cada interação com o Sinal Verde deve gerar:

```sql
INSERT INTO compliance_reviews (
  campanha_id, asset_id, tipo_conteudo, conteudo_enviado,
  status, resultado, riscos_identificados, recomendacoes
) VALUES (...);

INSERT INTO audit_logs (
  user_id, campanha_id, acao, dados_novos
) VALUES (
  auth.uid(), campanha_id, 'sinal_verde_envio',
  '{"asset_id": "...", "status_retornado": "aprovado"}'
);
```

---

## EDGE FUNCTION: sinal-verde-callback

Para receber callbacks assíncronos:

```typescript
// supabase/functions/sinal-verde-callback/index.ts
Deno.serve(async (req) => {
  // Verificar secret header
  const secret = req.headers.get("X-Sinal-Verde-Secret");
  if (secret !== Deno.env.get("SINAL_VERDE_WEBHOOK_SECRET")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await req.json();

  // Atualizar compliance_review
  await supabaseAdmin
    .from("compliance_reviews")
    .update({
      status: body.status,
      resultado: body.resultado,
      revisado_em: new Date().toISOString(),
    })
    .eq("id", body.review_id);

  // Atualizar library_asset
  if (body.asset_id) {
    await supabaseAdmin
      .from("library_assets")
      .update({ compliance_status: body.status })
      .eq("id", body.asset_id);
  }

  return new Response("OK");
});
```

---

## PRÓXIMOS PASSOS

1. Implementar mock no frontend (botão "Enviar para Sinal Verde")
2. Criar Edge Function `sinal-verde-callback`
3. Quando Sinal Verde tiver API real: trocar mock por HTTP real
4. Configurar webhook secret
