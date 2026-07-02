# HANDOFF ANTIGRAVITY — CONEXÃO DADOS REAIS

> LEIA TUDO ANTES DE ESCREVER UMA LINHA DE CÓDIGO.
> Data: 2026-06-11 | Checkpoint: 05

---

## CONTEXTO

O banco DEV Supabase está criado e vazio. O frontend roda com dados mock.
Sua missão: conectar o frontend a dados reais.

**Supabase:**
- URL: `https://oshiovjmopuyrxzborli.supabase.co`
- Publishable Key: `sb_publishable_DwBJeZt-yNvsn9yilICuxw_HNjnX98N`
- Schema: 15 tabelas criadas, RLS ativo, PostGIS habilitado

**App path:** `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app`
**SQLite local:** `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db` (980MB, 9.6M registros)

---

## TAREFAS EM ORDEM

### TAREFA 1 — Gerar database.types.ts atualizado

O arquivo `app/src/lib/database.types.ts` precisa refletir o schema atual do Supabase.

Opção A (Supabase CLI):
```bash
npx supabase gen types typescript --project-id oshiovjmopuyrxzborli > app/src/lib/database.types.ts
```

Opção B (manual): Copiar os types do Supabase Dashboard → API → TypeScript

### TAREFA 2 — Pipeline TSE: SQLite → Supabase

Script existente: `app/scripts/pipeline_tse_supabase.py`

**ATUALIZAR NO SCRIPT:**
```python
SUPABASE_URL = "https://oshiovjmopuyrxzborli.supabase.co"
# USAR service_role key (NÃO a publishable) — pegar em Settings → API → service_role
```

**Ordem de importação:**
1. `tse_locais_votacao` — locais de votação com lat/lng (trigger auto-cria geo)
2. `tse_candidatos` — candidatos
3. `tse_votacao_secao` — votação por seção (maior tabela, ~6.7M rows)
4. `tse_perfil_eleitorado` — perfil demográfico

**Executar:**
```bash
pip install supabase python-dotenv
python pipeline_tse_supabase.py --table tse_locais_votacao --batch 500
python pipeline_tse_supabase.py --table tse_candidatos --batch 500
python pipeline_tse_supabase.py --table tse_votacao_secao --batch 500
python pipeline_tse_supabase.py --table tse_perfil_eleitorado --batch 500
```

**ATENÇÃO:** A tabela `tse_votacao_secao` tem ~6.7M rows. Vai demorar. Usar `--batch 1000` e `--limit` para testar primeiro:
```bash
python pipeline_tse_supabase.py --table tse_votacao_secao --batch 1000 --limit 10000
```

**VERIFICAR DEPOIS:**
- No SQL Editor do Supabase: `SELECT COUNT(*) FROM tse_locais_votacao;`
- Confirmar que `geo` foi preenchido automaticamente (trigger)

### TAREFA 3 — Configurar Auth básico

Para o RLS funcionar, precisa de um user autenticado.

1. No Supabase Dashboard → Authentication → Users → "Add user"
2. Criar: `theobarrosfotografo@gmail.com` com senha
3. Anotar o `user_id` (UUID)

### TAREFA 4 — Seed: criar campanha de teste

No SQL Editor do Supabase, rodar com o UUID do user criado:

```sql
INSERT INTO campanhas (user_id, nome_candidato, cargo, sg_uf, sg_partido, nr_candidato, status)
VALUES (
  'UUID_DO_USER_AQUI',
  'Natthalia Paccola',
  'Deputada Federal',
  'SP',
  'SOLIDARIEDADE',
  '77',
  'ativa'
);
```

Anotar o `id` da campanha criada.

### TAREFA 5 — Substituir mocks nos componentes

Todos os componentes usam arrays hardcoded. Substituir por hooks Supabase.

**Hooks já existentes (prontos):**
- `app/src/hooks/useCampanha.ts` — busca campanha ativa
- `app/src/hooks/useScores.ts` — busca scores territoriais

**Hooks a criar:**
- `useLocaisVotacao.ts` — busca locais de votação por município/raio
- `useInteligencia.ts` — busca notícias territoriais
- `usePerfil.ts` — busca perfil demográfico

**Componentes a atualizar:**

| Componente | Mock atual | Hook a usar |
|------------|-----------|-------------|
| `routes/dashboard/index.tsx` | `KPIS`, `ACOES`, `NARRATIVAS`, `CONCORRENCIA`, `NODES` | `useCampanha()` + `useScores()` |
| `routes/mapa/index.tsx` | `LOCAIS_VOTACAO`, `NOTICIAS_MOCK` | `useLocaisVotacao()` + `useInteligencia()` |
| `routes/ranking/index.tsx` | Mock arrays | `useScores({ limit: 50 })` |
| `routes/warroom/index.tsx` | Mock arrays | `useCampanha()` + `useScores()` + `useInteligencia()` |
| `routes/match/index.tsx` | Mock arrays | `useScores()` (2 territórios) |

**Padrão para cada componente:**
```tsx
// ANTES (mock)
const KPIS = [{ label: "IOC", valor: "88.4" }, ...];

// DEPOIS (real)
import { useCampanha } from "~/hooks/useCampanha";
import { useScores } from "~/hooks/useScores";

function Dashboard() {
  const { campanha, loading: campLoading } = useCampanha();
  const { scores, medias, loading: scoresLoading } = useScores({
    campanhaId: campanha?.id ?? null,
  });

  if (campLoading || scoresLoading) return <LoadingScreen />;
  if (!campanha) return <NoCampanhaScreen />;

  // Usar medias.ioc, medias.iat, medias.cvp, medias.risco
}
```

### TAREFA 6 — Calcular scores para seed

Depois de importar dados TSE e criar campanha, rodar no SQL Editor:

```sql
-- Para cada município relevante de SP
SELECT fn_calcular_scores('UUID_CAMPANHA', cd_municipio)
FROM (SELECT DISTINCT cd_municipio FROM tse_locais_votacao WHERE sg_uf = 'SP' LIMIT 50) sub;
```

Isso popula `scores_territoriais` com valores iniciais (random por enquanto — cálculo real vem depois).

### TAREFA 7 — Refresh materialized views

```sql
REFRESH MATERIALIZED VIEW mv_espectro_zona;
REFRESH MATERIALIZED VIEW mv_perfil_zona;
REFRESH MATERIALIZED VIEW mv_resumo_municipio;
```

---

## REGRAS

1. **NÃO mudar o Design System** — cores, fontes, layout ficam como estão
2. **NÃO mudar a estrutura de rotas** — sidebar e navegação ficam como estão
3. **NÃO remover vinxi do node_modules** — mesmo sem usar nos scripts, TanStack Start depende dele
4. **USAR `npx vite --port 3000`** para rodar — NÃO usar `npm run dev` com vinxi
5. **Manter fallback mock** — se Supabase não retornar dados, mostrar estado vazio com mensagem, não crashar
6. **Testar cada tela** depois de substituir os mocks

---

## COMO RODAR

```powershell
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
npm install
npx vite --port 3000
```

---

## CREDENCIAIS NECESSÁRIAS

| Item | Onde pegar |
|------|-----------|
| Supabase URL | `https://oshiovjmopuyrxzborli.supabase.co` |
| Publishable Key | `sb_publishable_DwBJeZt-yNvsn9yilICuxw_HNjnX98N` |
| Service Role Key | Supabase Dashboard → Settings → API → service_role (NÃO expor no frontend) |

---

## VALIDAÇÃO FINAL

Depois de tudo:
1. `localhost:3001/dashboard` → mostra KPIs reais do Supabase
2. `localhost:3001/mapa` → mostra locais reais no mapa
3. `localhost:3001/ranking` → mostra ranking com scores calculados
4. Console do browser sem erros de Supabase
5. Network tab mostra requests para `oshiovjmopuyrxzborli.supabase.co` retornando 200
