# PLANO — 25/06/2026
## Onboarding: Primeiro Candidato Real no Radar Eleitoral

---

## OBJETIVO DO DIA

Cadastrar o primeiro candidato real do zero na plataforma, validar que todas as ferramentas funcionam com dados reais do PR, e entregar um demo funcional.

---

## CRONOGRAMA

### 08h00 — PRÉ-SESSÃO (Antigravity executa sozinho)

**Verificar dados importados (30min)**
```bash
cd app/scripts
python check_status.py
```
Confirmar que candidatos + votação PR chegaram no banco (import rodou a noite toda).

Se candidatos ainda zerados:
```bash
python importar_estados_tse.py --ufs PR --tabelas candidatos votacao
```

**Verificar geocodificação (10min)**
Checar se locais de votação têm lat/lng. Se não:
```bash
python geocodificar_centroides.py --ufs PR
```

---

### 09h00 — SESSÃO COM THEO

#### BLOCO 1 — Dados (09h00–09h30)
Theo confirma dados reais visíveis no mapa:
- Locais de votação Curitiba, Paranaguá, SJP
- Calor eleitoral funcionando
- Filtro por município ativo

Se mapa vazio → Antigravity aciona `check_status.py` e verifica queries.

---

#### BLOCO 2 — Cadastro do Candidato (09h30–10h30)

**Passo 1 — Criar campanha no banco**

```sql
INSERT INTO campanhas (
  nm_candidato, nm_urna, sg_partido, nr_partido,
  cd_cargo, ds_cargo, sg_uf, cd_municipio, nm_municipio,
  ano_eleicao, nr_candidato, url_foto, links_redes
) VALUES (
  'NOME COMPLETO', 'NOME URNA', 'PARTIDO', 00,
  13, 'VEREADOR', 'PR', 75353, 'CURITIBA',
  2026, '0000', null, '{}'
) RETURNING id;
```

**Passo 2 — Criar access_key para o candidato**
```sql
INSERT INTO access_keys (campaign_id, role, key_hash)
VALUES ('<id_acima>', 'admin', encode(gen_random_bytes(32), 'hex'))
RETURNING *;
```

**Passo 3 — Configurar meta eleitoral**
Definir com Theo:
- Cargo pretendido
- Municípios alvo
- Meta de votos
- Orçamento de campanha

**Passo 4 — Validar no frontend**
Acessar radareleitoral.ia.br com a access_key gerada e confirmar que o candidato vê seus dados isolados.

---

#### BLOCO 3 — Relatório Automático por IA (10h30–11h30)

Testar geração de relatório via Gemini para o candidato recém-cadastrado:
- Perfil do eleitorado por município
- Zonas de maior potencial
- Recomendações estratégicas
- Regiões de rejeição (dados históricos 2024)

---

#### BLOCO 4 — Demo Final (11h30–12h00)

Gravar tela mostrando fluxo completo:
1. Login com access_key do candidato
2. Mapa com dados reais PR
3. Seleção de municípios (Paranaguá, Curitiba, SJP)
4. Meta eleitoral calculada
5. Relatório gerado por IA
6. Exportar PDF do relatório

---

## TAREFAS — ANTIGRAVITY (executar antes de 09h00)

### TAREFA 1 — Verificar e confirmar dados PR no banco
```
python check_status.py
```
Resultado esperado:
- tse_locais_votacao [PR]: ~66.460
- tse_candidatos [PR]: > 0
- tse_perfil_eleitorado [PR]: ~1.067.988
- tse_votacao_secao [PR]: > 0
- locais COM coords: > 0

### TAREFA 2 — Se candidatos zerados: reimportar
```
python importar_estados_tse.py --ufs PR --tabelas candidatos votacao
```
Aguardar conclusão (ZIP de 61MB + 83MB = ~25min).

### TAREFA 3 — Se coords zeradas: rodar geo
```
python geocodificar_centroides.py --ufs PR
```
Aguardar conclusão (~15min).

### TAREFA 4 — Criar migration 020: tabela candidatos_campanha
Criar tabela para armazenar configurações específicas de cada candidato cliente:
```sql
CREATE TABLE IF NOT EXISTS candidatos_campanha (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES campanhas(id) ON DELETE CASCADE,
  sg_uf TEXT NOT NULL,
  municipios_alvo INTEGER[] DEFAULT '{}',
  meta_votos INTEGER,
  orcamento_cents INTEGER,
  cargo_pretendido TEXT,
  observacoes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE candidatos_campanha ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidatos_campanha FORCE ROW LEVEL SECURITY;
CREATE POLICY "candidatos_campanha_own" ON candidatos_campanha
  FOR ALL USING (
    campaign_id IN (
      SELECT campaign_id FROM access_keys
      WHERE key_hash = current_setting('request.headers', true)::json->>'x-access-key'
    )
  );
```

### TAREFA 5 — Testar endpoint de relatório IA
Via Supabase Dashboard > Edge Functions > varrer-noticias ou gerar-relatorio:
- Confirmar que a função está ativa
- Fazer chamada de teste com `cd_municipio = 75353` (Curitiba) e `sg_uf = PR`
- Documentar response time

### TAREFA 6 — Preparar seed do candidato demo
Criar arquivo `seed_candidato_demo_pr.sql` com INSERT pronto para o candidato de amanhã (campos em branco, Theo preenche na sessão):
```sql
-- PREENCHER: nm_candidato, nm_urna, sg_partido, nr_candidato, cd_cargo
INSERT INTO campanhas (nm_candidato, nm_urna, sg_partido, nr_partido, cd_cargo, ds_cargo, sg_uf, ano_eleicao)
VALUES ('', '', '', 0, 0, '', 'PR', 2026)
RETURNING id, nm_candidato, sg_uf;
```

---

## CRITÉRIOS DE SUCESSO DO DIA

- [ ] Candidato cadastrado e visível no sistema com dados reais
- [ ] Mapa do PR funcionando com locais de votação + calor eleitoral
- [ ] Meta eleitoral calculada com base em dados 2024
- [ ] Relatório de IA gerado para pelo menos 1 município
- [ ] Access_key funcionando para login isolado do candidato
- [ ] Demo gravado (5 min)

---

## RISCOS E PLANOS B

| Risco | Plano B |
|-------|---------|
| Candidatos ainda sem dados | Usar dados de votação 2024 já disponíveis no TSE público via query direta |
| Coords sem geocodificação | Usar centroides fixos por município (tabela IBGE offline) |
| Edge function travada | Chamar Gemini direto via API key no frontend |
| Mapa lento | Ativar cache na materialized view |

---

*Documento criado em 24/06/2026 — Radar Eleitoral / Volare Intelligence*
