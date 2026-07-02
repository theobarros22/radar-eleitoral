# HANDOFF ANTIGRAVITY â€” VARREDURA AUTOMÃTICA DE NOTÃCIAS

> PRIORIDADE MÃXIMA â€” Implementar ANTES de tudo
> Data: 2026-06-11 | Depende de: banco DEV criado (CHECKPOINT_05)
> LEIA TUDO ANTES DE ESCREVER UMA LINHA DE CÃ“DIGO.

---

## OBJETIVO

Implementar varredura automÃ¡tica de portais de notÃ­cias locais para qualquer municÃ­pio.
O sistema deve buscar notÃ­cias, classificar por tema/sentimento/urgÃªncia via Gemini, e exibir no mapa tÃ¡tico.

**Caso de uso:** Campanha em MaricÃ¡/RJ â†’ sistema varre portais locais diariamente â†’ classifica "escola sem professor no centro = educaÃ§Ã£o, negativo, urgÃªncia 8" â†’ aparece como diamante azul no mapa â†’ coordenador sabe que precisa de narrativa sobre educaÃ§Ã£o naquela regiÃ£o.

---

## O QUE JÃ EXISTE

| Componente | Status | Arquivo |
|-----------|--------|---------|
| Tabela `inteligencia_territorial` | âœ… Criada no Supabase | `000_FULL_DEV_SETUP.sql` |
| Edge Function `varrer-noticias` | âœ… CÃ³digo pronto, NÃƒO deployada | `app/supabase/functions/varrer-noticias/index.ts` |
| Layer de dores no mapa | âœ… Funcional com dados mock | `app/src/routes/mapa/index.tsx` |
| Cores por tema | âœ… Configuradas | `app/src/lib/temas.ts` |
| ENUMs (tema, sentimento) | âœ… Criados no banco | `000_FULL_DEV_SETUP.sql` |

---

## TAREFA 1 â€” âœ… CONCLUÃDA â€” APIs Configuradas

As chaves jÃ¡ estÃ£o no arquivo `app/.env`:

```
GEMINI_API_KEY=<REDACTED>
GOOGLE_SEARCH_API_KEY=<REDACTED_ROTATE_KEY>
GOOGLE_SEARCH_CX=65075c5ee47f74cea
```

**NÃƒO PRECISA CRIAR NADA. Apenas usar essas chaves.**

Para o deploy da Edge Function, configurar como secrets:
```bash
supabase secrets set GEMINI_API_KEY=<REDACTED>
supabase secrets set GOOGLE_SEARCH_API_KEY=<REDACTED_ROTATE_KEY>
supabase secrets set GOOGLE_SEARCH_CX=65075c5ee47f74cea
```

**Custo:** $5 por 1.000 queries. Varredura diÃ¡ria de 1 municÃ­pio = 6 queries/dia = ~180/mÃªs = < $1/mÃªs.

---

## TAREFA 2 â€” Corrigir Edge Function

A Edge Function tem pequenos ajustes necessÃ¡rios antes do deploy:

### 2.1 A tabela `campanhas` nÃ£o tem campo `municipio`
A function busca `campanha.municipio` mas o campo nÃ£o existe na tabela `campanhas`.

**FIX:** Usar os territÃ³rios vinculados:

```typescript
// SUBSTITUIR ESTE TRECHO:
const { data: campanha } = await supabase
  .from("campanhas")
  .select("id, municipio, sg_uf")
  .eq("id", campanha_id)
  .single();

const municipio = campanha.municipio ?? "MaricÃ¡";
const uf = campanha.sg_uf ?? "RJ";

// POR ESTE:
const { data: campanha } = await supabase
  .from("campanhas")
  .select("id, sg_uf")
  .eq("id", campanha_id)
  .single();

// Buscar municÃ­pios dos territÃ³rios vinculados
const { data: territorios } = await supabase
  .from("campanha_territorios")
  .select("cd_municipio, sg_uf")
  .eq("campanha_id", campanha_id)
  .eq("ativo", true);

// Se nÃ£o tiver territÃ³rios, aceitar municipio como parÃ¢metro do request
const body = await req.json();
const municipio = body.municipio ?? "MaricÃ¡";
const uf = campanha?.sg_uf ?? body.uf ?? "RJ";
```

### 2.2 Upsert precisa de unique constraint em url_fonte
O upsert usa `onConflict: "url_fonte"` mas nÃ£o existe unique index nessa coluna.

**FIX:** Rodar no SQL Editor do Supabase:
```sql
CREATE UNIQUE INDEX idx_intel_url_unica 
ON inteligencia_territorial(campanha_id, url_fonte) 
WHERE url_fonte IS NOT NULL;
```

### 2.3 Adicionar municipio como campo na tabela campanhas (opcional mas Ãºtil)
```sql
ALTER TABLE campanhas ADD COLUMN municipio VARCHAR(200);
ALTER TABLE campanhas ADD COLUMN nm_municipio VARCHAR(200);
```

---

## TAREFA 3 â€” Deploy da Edge Function

```bash
# Instalar Supabase CLI se nÃ£o tiver
npm install -g supabase

# Login
supabase login

# Linkar projeto
supabase link --project-ref oshiovjmopuyrxzborli

# Configurar secrets (chaves jÃ¡ definidas)
supabase secrets set GEMINI_API_KEY=<REDACTED>
supabase secrets set GOOGLE_SEARCH_API_KEY=<REDACTED_ROTATE_KEY>
supabase secrets set GOOGLE_SEARCH_CX=65075c5ee47f74cea

# Deploy
supabase functions deploy varrer-noticias --project-ref oshiovjmopuyrxzborli
```

### Testar:
```bash
curl -X POST https://oshiovjmopuyrxzborli.supabase.co/functions/v1/varrer-noticias \
  -H "Authorization: Bearer SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"campanha_id": "UUID_DA_CAMPANHA", "municipio": "MaricÃ¡", "uf": "RJ"}'
```

---

## TAREFA 4 â€” Configurar Cron (varredura automÃ¡tica diÃ¡ria)

No SQL Editor do Supabase:

```sql
-- Habilitar pg_cron (jÃ¡ deve estar habilitado)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Criar job: varrer notÃ­cias todo dia Ã s 6h (BRT = 9h UTC)
SELECT cron.schedule(
  'varredura-diaria',
  '0 9 * * *',
  $$
  SELECT net.http_post(
    'https://oshiovjmopuyrxzborli.supabase.co/functions/v1/varrer-noticias',
    '{"campanha_id": "UUID_DA_CAMPANHA_ATIVA"}',
    '{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_KEY"}'::jsonb
  );
  $$
);
```

**ATENÃ‡ÃƒO:** Substituir `UUID_DA_CAMPANHA_ATIVA` e `SERVICE_ROLE_KEY` pelos valores reais.

---

## TAREFA 5 â€” Criar hook useInteligencia

Arquivo: `app/src/hooks/useInteligencia.ts`

```typescript
import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";

interface Noticia {
  id: string;
  titulo: string;
  resumo: string | null;
  fonte: string;
  url_fonte: string | null;
  tema: string;
  sentimento: string;
  urgencia: number;
  bairro: string | null;
  municipio: string;
  latitude: number | null;
  longitude: number | null;
  palavras_chave: string[] | null;
  criado_em: string;
}

interface UseInteligenciaOptions {
  campanhaId: string | null;
  municipio?: string;
  tema?: string;
  limit?: number;
}

export function useInteligencia({ campanhaId, municipio, tema, limit = 50 }: UseInteligenciaOptions) {
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campanhaId) return;

    async function fetch() {
      setLoading(true);
      try {
        let query = supabase
          .from("inteligencia_territorial")
          .select("*")
          .eq("campanha_id", campanhaId!)
          .eq("ativo", true)
          .order("urgencia", { ascending: false })
          .limit(limit);

        if (municipio) query = query.eq("municipio", municipio);
        if (tema) query = query.eq("tema", tema);

        const { data, error: err } = await query;
        if (err) throw err;
        setNoticias(data ?? []);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, [campanhaId, municipio, tema, limit]);

  // Contagem por tema
  const porTema = noticias.reduce((acc, n) => {
    acc[n.tema] = (acc[n.tema] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // UrgÃªncia mÃ©dia
  const urgenciaMedia = noticias.length
    ? noticias.reduce((s, n) => s + n.urgencia, 0) / noticias.length
    : 0;

  return { noticias, porTema, urgenciaMedia, loading, error };
}
```

---

## TAREFA 6 â€” Substituir mocks do mapa por dados reais

No arquivo `app/src/routes/mapa/index.tsx`:

1. Remover `NOTICIAS_MOCK` array
2. Importar `useInteligencia` e `useCampanha`
3. Renderizar diamantes com dados reais
4. Manter fallback: se array vazio, mostrar mensagem "Nenhuma notÃ­cia detectada. Execute a varredura."

---

## TAREFA 7 â€” BotÃ£o de varredura manual no frontend

Adicionar botÃ£o no Mapa TÃ¡tico ou na Sala de Crise:

```tsx
async function executarVarredura() {
  setVarrendo(true);
  const { data, error } = await supabase.functions.invoke("varrer-noticias", {
    body: { campanha_id: campanha.id, municipio: "MaricÃ¡", uf: "RJ" },
  });
  if (!error) {
    // Recarregar notÃ­cias
    refetchNoticias();
  }
  setVarrendo(false);
}
```

BotÃ£o no estilo Kinetic Command:
```tsx
<button
  onClick={executarVarredura}
  disabled={varrendo}
  className="border border-primary text-primary px-4 py-2 text-label-caps tracking-widest hover:bg-primary hover:text-[#050505] transition-all disabled:opacity-50"
>
  {varrendo ? "VARRENDO..." : "EXECUTAR VARREDURA"}
</button>
```

---

## CREDENCIAIS â€” âœ… TODAS CONFIGURADAS

Todas as chaves jÃ¡ estÃ£o em `app/.env`. Para a Edge Function, configurar como Supabase Secrets (ver TAREFA 1).

| Chave | Valor | Status |
|-------|-------|--------|
| GEMINI_API_KEY | `<REDACTED>` | âœ… |
| GOOGLE_SEARCH_API_KEY | `<REDACTED_ROTATE_KEY>` | âœ… |
| GOOGLE_SEARCH_CX | `65075c5ee47f74cea` | âœ… |

**Custo total estimado:** R$15-30/mÃªs para varredura diÃ¡ria de 1 municÃ­pio.

---

## VALIDAÃ‡ÃƒO FINAL

1. Chamar Edge Function manualmente â†’ retorna JSON com contagem por tema
2. `SELECT COUNT(*), tema FROM inteligencia_territorial GROUP BY tema;` â†’ mostra distribuiÃ§Ã£o
3. Mapa TÃ¡tico mostra diamantes coloridos com dados reais
4. Clicar em diamante â†’ mostra detalhes da notÃ­cia, sentimento, urgÃªncia
5. Cron funciona â†’ dia seguinte tem novos registros automaticamente

---

## PORTAIS RELEVANTES POR MUNICÃPIO (EXEMPLOS)

### MaricÃ¡/RJ
- omarica.com.br
- leiasecamarica.com.br
- g1.globo.com (filtro MaricÃ¡)
- prefeitura.marica.rj.gov.br
- marica.rj.gov.br

### ConfiguraÃ§Ã£o genÃ©rica (qualquer cidade)
O Google Custom Search com query `"nome_cidade" "UF" tema` jÃ¡ cobre os portais locais automaticamente sem precisar listar cada um.


