# RADAR ELEITORAL â€” PLANO DE TESTES
**Data:** 2026-06-13
**Foco:** Escopo territorial, seguranÃ§a, fallback, regras de negÃ³cio

---

## 1. TESTES DE ESCOPO TERRITORIAL (UF_LOCK)

### Teste 1.1 â€” Deputado Federal RJ
**Setup:** Campanha cargo=deputado_federal, sg_uf=RJ, uf_lock=RJ
**Input:** Lista de territÃ³rios [NiterÃ³i/RJ, SÃ£o Paulo/SP, Belo Horizonte/MG, MaricÃ¡/RJ]
**Esperado:** `filterTerritoriesByScope` retorna apenas [NiterÃ³i/RJ, MaricÃ¡/RJ]
**Validar:**
- `validateTerritoryScope(campaign, {sg_uf: "RJ"})` â†’ true
- `validateTerritoryScope(campaign, {sg_uf: "SP"})` â†’ false
- `validateTerritoryScope(campaign, {sg_uf: "MG"})` â†’ false
- `getAllowedScope(campaign).allowed_uf` â†’ ["RJ"]
- `getAllowedScope(campaign).allowed_municipio` â†’ null (UF inteira)

### Teste 1.2 â€” Deputado Estadual SP
**Setup:** Campanha cargo=deputado_estadual, sg_uf=SP, uf_lock=SP
**Input:** Lista de territÃ³rios [Campinas/SP, NiterÃ³i/RJ, Santos/SP]
**Esperado:** Retorna apenas [Campinas/SP, Santos/SP]
**Validar:**
- Qualquer territÃ³rio RJ â†’ false
- Qualquer territÃ³rio SP â†’ true

### Teste 1.3 â€” Vereador NiterÃ³i
**Setup:** Campanha cargo=vereador, sg_uf=RJ, cd_municipio_base=3302403, municipio_lock=3302403
**Input:** [NiterÃ³i/RJ, SÃ£o GonÃ§alo/RJ, MaricÃ¡/RJ]
**Esperado:** Retorna apenas [NiterÃ³i/RJ]
**Validar:**
- `getAllowedScope(campaign).level` â†’ "municipio"
- `getAllowedScope(campaign).allowed_municipio` â†’ 3302403
- SÃ£o GonÃ§alo (mesmo UF, outro municÃ­pio) â†’ false

### Teste 1.4 â€” Prefeito MaricÃ¡
**Setup:** Campanha cargo=prefeito, sg_uf=RJ, cd_municipio_base=3302601, municipio_lock=3302601
**Input:** [MaricÃ¡/RJ, NiterÃ³i/RJ]
**Esperado:** Retorna apenas [MaricÃ¡/RJ]

### Teste 1.5 â€” Presidente
**Setup:** Campanha cargo=presidente, sg_uf=DF
**Input:** [BrasÃ­lia/DF, SÃ£o Paulo/SP, Manaus/AM, Porto Alegre/RS]
**Esperado:** Retorna todos (nacional)
**Validar:**
- `getAllowedScope(campaign).level` â†’ "nacional"
- `getAllowedScope(campaign).allowed_uf` â†’ null

### Teste 1.6 â€” TerritÃ³rio fora do escopo â†’ assertScope
**Setup:** Deputado Federal RJ
**Input:** `assertScope(campaign, {sg_uf: "SP"})`
**Esperado:** Throw Error com mensagem "ESCOPO_VIOLADO"

### Teste 1.7 â€” classifyTerritoryRelation
**Setup:** Deputado Federal RJ, base em NiterÃ³i (3302403)
**Validar:**
- NiterÃ³i â†’ "base_eleitoral"
- SÃ£o GonÃ§alo (em territorios_expansao) â†’ "expansao"
- Volta Redonda (em territorios_defesa) â†’ "defesa"
- Cabo Frio (no RJ mas sem classificaÃ§Ã£o) â†’ "oportunidade_emergente"
- SÃ£o Paulo/SP â†’ "fora_do_escopo"

### Teste 1.8 â€” buildScopeFilter
**Setup:** Deputado Federal RJ
**Esperado:** `{ sg_uf: "RJ" }`
**Setup:** Vereador NiterÃ³i
**Esperado:** `{ sg_uf: "RJ", cd_municipio: 3302403 }`
**Setup:** Presidente
**Esperado:** `{}`

---

## 2. TESTES DE SEGURANÃ‡A

### Teste 2.1 â€” Isolamento entre campanhas (RLS)
**Setup:** User A com Campanha 1, User B com Campanha 2
**AÃ§Ã£o:** User A tenta SELECT em dados da Campanha 2
**Esperado:** Retorna 0 registros (RLS bloqueia)
**Tabelas a testar:** campanhas, scores_territoriais, inteligencia_territorial, narratives, crisis_alerts, library_assets

### Teste 2.2 â€” User sem campanha
**Setup:** User autenticado sem nenhuma campanha
**AÃ§Ã£o:** SELECT em qualquer tabela com RLS
**Esperado:** Retorna 0 registros

### Teste 2.3 â€” Roles diferentes
**Setup:** Campanha com admin (User A) e leitura (User B)
**AÃ§Ã£o User B:** INSERT em narratives
**Esperado:** Bloqueado (role 'leitura' nÃ£o tem INSERT)
**AÃ§Ã£o User B:** SELECT em narratives
**Esperado:** Retorna dados (leitura permitida)

### Teste 2.4 â€” Gemini key nÃ£o exposta
**Validar:**
- `grep -r "<REDACTED>" app/src/` â†’ 0 resultados (remover de performance/index.tsx)
- `grep -r "GEMINI_API_KEY" app/src/` â†’ 0 resultados em cÃ³digo de produÃ§Ã£o
- `.env` contÃ©m `GEMINI_API_KEY` â†’ OK somente para dev local
- Build output (`dist/`) nÃ£o contÃ©m key â†’ verificar com grep

### Teste 2.5 â€” Service role nÃ£o no frontend
**Validar:**
- `grep -r "service_role\|SERVICE_ROLE" app/src/` â†’ 0 resultados
- `VITE_` prefix nÃ£o usado em chaves sensÃ­veis

### Teste 2.6 â€” noindex em rotas privadas
**Validar:** Todas as rotas internas tÃªm `<meta name="robots" content="noindex,nofollow">`
**Rotas:** /dashboard, /warroom, /mapa, /performance, /narrativas, /crise, /biblioteca, /relatorios, /config, /auditoria, /monitoramento, /analise/candidato

---

## 3. TESTES DE FALLBACK

### Teste 3.1 â€” Supabase offline â†’ frontend nÃ£o quebra
**Setup:** Desabilitar Supabase temporariamente (URL invÃ¡lida)
**Esperado:**
- Dashboard carrega com dados mock
- Mapa carrega com locais mock
- Ranking carrega com territÃ³rios mock
- Nenhuma tela branca
- Console.error registra falha mas nÃ£o crasha
- Badge "Dados simulados" exibido

### Teste 3.2 â€” Gemini offline â†’ Edge Function retorna fallback
**Setup:** GEMINI_API_KEY vazia ou invÃ¡lida na Edge Function
**Esperado:**
- `generate-narrative` retorna `{ error: "ia_indisponivel", fallback: true }` + template genÃ©rico
- Frontend exibe mensagem "IA temporariamente indisponÃ­vel"
- NÃ£o crasha

### Teste 3.3 â€” Supabase sem dados â†’ campanha fallback
**Setup:** Supabase online mas sem nenhuma campanha no banco
**Esperado:**
- `useCampanha` usa CAMPANHA_FALLBACK
- Dashboard funciona com mock
- UF_LOCK nÃ£o Ã© undefined

### Teste 3.4 â€” Edge Function sem auth â†’ 401
**Setup:** Request para Edge Function sem header Authorization
**Esperado:** HTTP 401 com `{ error: "NÃ£o autorizado" }`

---

## 4. TESTES DE REGRA DE NEGÃ“CIO

### Teste 4.1 â€” Onboarding â†’ campanha criada
**Fluxo:**
1. Login com novo user
2. Redireciona para /onboarding
3. Preencher: cargo=deputado_federal, uf=RJ, municÃ­pio_base=NiterÃ³i
4. Submeter
**Esperado:**
- Campanha criada com uf_lock='RJ'
- Redirecionar para /warroom
- Sidebar mostra nome do candidato (nÃ£o hardcoded)

### Teste 4.2 â€” Score nÃ£o salva fora do escopo
**Setup:** Deputado Federal RJ
**AÃ§Ã£o:** Edge Function calcular-scores tenta salvar score para cd_municipio de SP
**Esperado:** Bloqueado por UF_LOCK check ou RLS

### Teste 4.3 â€” Concorrente fora do escopo
**Setup:** Deputado Federal RJ
**AÃ§Ã£o:** INSERT competitor com sg_uf='SP'
**Esperado:** Aceito pelo banco (concorrente pode ser de outra UF para referÃªncia) MAS frontend filtra e nÃ£o exibe

### Teste 4.4 â€” Narrativa com compliance
**Fluxo:**
1. Gerar narrativa via generate-narrative
2. ClassificaÃ§Ã£o de risco retorna risco_juridico=8
3. Sistema recomenda "validaÃ§Ã£o no Sinal Verde"
4. BotÃ£o "Enviar para Sinal Verde" habilitado
**Esperado:** Narrativa salva com compliance_status='aguardando_validacao'

### Teste 4.5 â€” Crise sem tom "combativo"
**Setup:** Gerar resposta de crise
**AÃ§Ã£o:** Enviar tom="combativo"
**Esperado:** Edge Function rejeita com erro "Tom nÃ£o permitido"
**Tons vÃ¡lidos:** tecnico, conciliador, firme_defensivo, institucional, empatico

### Teste 4.6 â€” Biblioteca recebe de mÃºltiplas origens
**Validar que library_assets pode receber itens de:**
- Narrativas (origem='narrativas')
- Crise (origem='crise')
- Monitoramento (origem='monitoramento')
- RelatÃ³rios (origem='relatorios')
- DiagnÃ³sticos (origem='diagnostico')

### Teste 4.7 â€” Redes sociais mÃºltiplas por plataforma
**Setup:** Campanha demo RJ
**AÃ§Ã£o:** Cadastrar 2 Instagrams
**Esperado:**
- Ambos salvos
- Apenas 1 pode ser principal=TRUE por plataforma
- Se tentar marcar 2 como principal â†’ constraint violation

---

## 5. TESTES DE INTEGRIDADE DO SEED

### Teste 5.1 â€” Seed RJ nÃ£o tem dados de SP
```sql
SELECT DISTINCT sg_uf FROM campanha_territorios WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 'RJ' SOMENTE

SELECT DISTINCT sg_uf FROM scores_territoriais WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 'RJ' SOMENTE

SELECT DISTINCT sg_uf FROM inteligencia_territorial WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 'RJ' SOMENTE

SELECT DISTINCT sg_uf FROM competitors WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 'RJ' SOMENTE
```

### Teste 5.2 â€” Seed cria entidades consistentes
```sql
-- Campanha existe
SELECT COUNT(*) FROM campanhas WHERE id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 1

-- 12 territÃ³rios RJ
SELECT COUNT(*) FROM campanha_territorios WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 12

-- 12 scores RJ
SELECT COUNT(*) FROM scores_territoriais WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 12

-- 5 concorrentes RJ
SELECT COUNT(*) FROM competitors WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 5

-- 15 notÃ­cias RJ
SELECT COUNT(*) FROM inteligencia_territorial WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 15

-- 8 perfis sociais
SELECT COUNT(*) FROM social_profiles WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Esperado: 8
```

---

## 6. COMO EXECUTAR

### Testes de electoralScope.ts
```bash
npx vitest run src/lib/electoralScope.test.ts
```
(Criar arquivo de teste quando implementar)

### Testes de RLS
```bash
# Via Supabase SQL Editor ou pgAdmin
# Usar SET ROLE para simular diferentes users
```

### Testes de fallback
```bash
# Alterar VITE_SUPABASE_URL para URL invÃ¡lida
# Verificar que app nÃ£o crasha
```

### Testes de seed
```bash
# Executar SEED_DEMO_RJ.sql no SQL Editor
# Rodar queries de validaÃ§Ã£o da seÃ§Ã£o 5
```

---

## CRITÃ‰RIOS DE APROVAÃ‡ÃƒO

| # | CritÃ©rio | Status |
|---|----------|--------|
| 1 | UF_LOCK bloqueia territÃ³rios fora do escopo | â¬œ |
| 2 | RLS isola dados entre campanhas | â¬œ |
| 3 | Chaves sensÃ­veis nÃ£o expostas no frontend | â¬œ |
| 4 | Supabase offline â†’ fallback sem crash | â¬œ |
| 5 | Gemini offline â†’ fallback sem crash | â¬œ |
| 6 | Seed RJ contÃ©m somente dados RJ | â¬œ |
| 7 | Tom "combativo" bloqueado | â¬œ |
| 8 | Compliance status funciona end-to-end | â¬œ |
| 9 | Onboarding cria campanha com uf_lock | â¬œ |
| 10 | Redes sociais: apenas 1 principal por plataforma | â¬œ |

