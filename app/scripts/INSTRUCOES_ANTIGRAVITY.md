# INSTRUCOES PARA ANTIGRAVITY
## Projeto: Radar Eleitoral | Volare Intelligence
## Atualizado em: 2026-06-26 (revisao 2)

Leia este arquivo COMPLETAMENTE antes de executar qualquer coisa.
Execute as tarefas NA ORDEM. Informe o Theo apos cada tarefa concluida.

---

## CONTEXTO DO PROJETO

- **Plataforma:** Radar Eleitoral — radareleitoral.ia.br
- **Banco:** Supabase PostgreSQL (projeto `oshiovjmopuyrxzborli`, sa-east-1)
- **Stack:** TanStack Start + React 19 + TypeScript + Tailwind + Shadcn UI
- **Scripts ETL:** `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts\`
- **ETL work dir:** `E:\RADAR ELEITORAL\` (NUNCA usar C: — pouco espaco)
- **Engenheiro responsavel:** Claude (arquiteto) + Antigravity (executor)

---

## TAREFA 1 — Corrigir candidatos MG (cd_municipio nulo)

**Status:** pendente
**Problema:** candidatos MG foram importados com cd_municipio=null (bug corrigido no script)
**Solucao:** deletar registros errados e reimportar com script corrigido

```powershell
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"

# Passo 1: deletar candidatos MG com cd_municipio nulo
python -c "
import requests
KEY = '<SUPABASE_SERVICE_ROLE_KEY — pegar em D:\PROJETO RADAR ELEITORAL\.secrets\radar.env, NUNCA colar aqui>'
h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'}
r = requests.delete('https://oshiovjmopuyrxzborli.supabase.co/rest/v1/tse_candidatos?sg_uf=eq.MG&ano_eleicao=eq.2024&cd_municipio=is.null', headers=h)
print(f'DELETE candidatos null: {r.status_code}')
"

# Passo 2: rodar ETL completo (cache reutiliza arquivos ja baixados)
python etl_mg_2024.py
```

**Obs:** Script tem cache — votacao, locais e perfil ja baixados nao baixam de novo. Apenas candidatos serao reimportados.

---

## TAREFA 2 — Aplicar Migration 026 (views de cruzamento)

**Status:** pendente
**Objetivo:** criar 5 views de inteligencia eleitoral no Supabase

```powershell
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\scripts"

python -c "
import requests, pathlib
KEY = '<SUPABASE_SERVICE_ROLE_KEY — pegar em D:\PROJETO RADAR ELEITORAL\.secrets\radar.env, NUNCA colar aqui>'
sql = pathlib.Path(r'C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\supabase\migrations\026_views_cruzamento.sql').read_text(encoding='utf-8')
h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'}
r = requests.post('https://oshiovjmopuyrxzborli.supabase.co/rest/v1/rpc/exec_sql', headers=h, json={'query': sql})
print(f'Migration 026: {r.status_code} {r.text[:300]}')
"
```

**Se der erro 404 ou 400 no rpc/exec_sql**, aplicar manualmente:
1. Acessar: https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/editor
2. Colar conteudo de: `app\supabase\migrations\026_views_cruzamento.sql`
3. Executar e verificar se as 5 views foram criadas:
   - `vw_resultado_zona`
   - `vw_ranking_territorial`
   - `vw_potencial_eleitoral`
   - `vw_perfil_demografico_zona`
   - `vw_resumo_municipal`

---

## TAREFA 3 — Deploy do novo modulo Compliance

**Status:** pendente
**Objetivo:** publicar a nova rota `/compliance` no Vercel

```powershell
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL"

git add app/src/routes/compliance/index.tsx app/src/routes/__root.tsx
git commit -m "feat: modulo compliance juridico eleitoral 2026"
git push
```

**Aguardar:** Vercel faz deploy automatico apos o push (~2 min).
Verificar em: https://radareleitoral.ia.br/compliance

---

## TAREFA 4 — Verificar contagens SP no Supabase

**Status:** pendente
**Objetivo:** confirmar que os dados SP 2024 estao completos (ja foram importados antes)

```powershell
python -c "
import requests
KEY = '<SUPABASE_SERVICE_ROLE_KEY — pegar em D:\PROJETO RADAR ELEITORAL\.secrets\radar.env, NUNCA colar aqui>'
h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Prefer': 'count=exact', 'Range-Unit': 'items', 'Range': '0-0'}
tabelas = [
    'tse_candidatos?sg_uf=eq.SP&ano_eleicao=eq.2024',
    'tse_votacao_secao?sg_uf=eq.SP&ano_eleicao=eq.2024',
    'tse_locais_votacao?sg_uf=eq.SP&ano_eleicao=eq.2024',
    'tse_perfil_eleitorado?sg_uf=eq.SP&ano_eleicao=eq.2024',
]
for t in tabelas:
    r = requests.get(f'https://oshiovjmopuyrxzborli.supabase.co/rest/v1/{t}', headers=h)
    print(f'{t.split(\"?\")[0]}: Content-Range={r.headers.get(\"Content-Range\", \"?\")}')
"
```

**Se alguma tabela SP estiver vazia ou com poucos registros**, avisar o Theo — pode ser necessario rodar `etl_sp_2024.py`.

**Referencia de registros esperados SP:**
- tse_candidatos SP: ~15.000+
- tse_votacao_secao SP: ~8.000.000+
- tse_locais_votacao SP: ~15.000+
- tse_perfil_eleitorado SP: ~3.000.000+

---

## TAREFA 5 — Verificar candidatos Natthalia Paccola no banco

**Status:** pendente
**Objetivo:** confirmar que a candidatura da Natthalia aparece corretamente

```powershell
python -c "
import requests, json
KEY = '<SUPABASE_SERVICE_ROLE_KEY — pegar em D:\PROJETO RADAR ELEITORAL\.secrets\radar.env, NUNCA colar aqui>'
h = {'apikey': KEY, 'Authorization': f'Bearer {KEY}'}
r = requests.get('https://oshiovjmopuyrxzborli.supabase.co/rest/v1/tse_candidatos?sg_uf=eq.SP&ano_eleicao=eq.2024&nm_candidato=ilike.*natthalia*&select=*', headers=h)
data = r.json()
if data:
    for c in data:
        print(json.dumps(c, ensure_ascii=False, indent=2))
else:
    print('Nenhum resultado encontrado para Natthalia em SP 2024')
    print('Tentando busca mais ampla...')
    r2 = requests.get('https://oshiovjmopuyrxzborli.supabase.co/rest/v1/tse_candidatos?sg_uf=eq.SP&ano_eleicao=eq.2024&nm_urna=ilike.*natthalia*&select=*', headers=h)
    print(r2.json())
"
```

---

## REGRAS IMPORTANTES

1. **NUNCA use C: para arquivos ETL** — usar sempre `E:\RADAR ELEITORAL\`
2. **Scripts tem cache** — se o .zip ja existe em E:\RADAR ELEITORAL\, nao baixa de novo
3. **Erros 409 no Supabase** sao normais (duplicatas) — pode ignorar
4. **Erros 400/404** — avisar o Theo com a mensagem completa
5. **Erros 403** na URL do TSE — avisar o Theo com a URL exata
6. Executar as tarefas NA ORDEM (1, 2, 3, 4, 5)
7. Reportar resultado de cada tarefa antes de comecar a proxima

---

## RELATORIO ESPERADO AO FINAL

```
TAREFA 1 — ETL MG candidatos:
  - Deletados X registros com cd_municipio=null
  - Importados Y candidatos com cd_municipio preenchido
  - Status: OK / ERRO

TAREFA 2 — Migration 026:
  - 5 views criadas: SIM / NAO
  - Status: OK / ERRO (com mensagem)

TAREFA 3 — Deploy:
  - Commit: OK
  - Push: OK
  - URL verificada: radareleitoral.ia.br/compliance

TAREFA 4 — SP contagens:
  - tse_candidatos SP: X registros
  - tse_votacao_secao SP: X registros
  - tse_locais_votacao SP: X registros
  - tse_perfil_eleitorado SP: X registros

TAREFA 5 — Natthalia:
  - Encontrada: SIM / NAO
  - Dados: [mostrar JSON]
```
