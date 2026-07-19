# C2 - Inventario de comparecimento/abstencao TSE-RJ

Data da inspeção: 19/07/2026. Escopo: arquivos locais e migrations; nenhum acesso ao Postgres remoto, MCP, deploy, git ou download.

## Resultado executivo

- O dataset necessário **já está local**: `D:\PROJETO RADAR ELEITORAL\detalhe_votacao_munzona_2022.zip`.
- O ZIP contém o membro `detalhe_votacao_munzona_2022_RJ.csv` com `QT_APTOS`, `QT_COMPARECIMENTO` e `QT_ABSTENCOES` oficiais.
- RJ/2022/1º turno tem 732 linhas: 183 zonas repetidas para cada um dos cargos 3, 5, 6 e 7. Os totais de presença são idênticos entre os quatro cargos, portanto a carga correta normaliza para 183 linhas.
- Cobertura: 92 municípios, 183 chaves município/zona, 0 voto em trânsito, 0 chave duplicada e 0 violação de `aptos = comparecimento + abstenções`.
- Totais únicos de RJ/2022/1º turno: **12.809.126 aptos**, **9.893.658 comparecimentos (77,239134%)** e **2.915.468 abstenções (22,760866%)**.
- O SQLite e as migrations existentes não armazenam esses campos oficiais. A migration 075 pendente ainda deriva presença de outras tabelas; ela não substitui a fonte exata do `detalhe_votacao_munzona`.

## Evidência do arquivo oficial local

| Item | Valor |
|---|---|
| ZIP | `D:\PROJETO RADAR ELEITORAL\detalhe_votacao_munzona_2022.zip` |
| Tamanho | 4.414.771 bytes |
| Modificado localmente | 17/06/2026 21:18:12 |
| SHA-256 | `FA31D4C652E78265D2CB5378D828B7079DFEB54CCF6D027C0968E0BC2725A85A` |
| Membro RJ | `detalhe_votacao_munzona_2022_RJ.csv` |
| `DT_GERACAO` do CSV | 17/06/2026 |
| Eleição | `CD_ELEICAO=546`, eleição ordinária, turno 1 |
| Cargos repetidos | 3 Governador, 5 Senador, 6 Deputado Federal, 7 Deputado Estadual |

Invariantes verificadas diretamente no ZIP, sem gravar arquivos:

- 183/183 zonas têm os mesmos totais de aptos/comparecimento/abstenções nos quatro cargos;
- `QT_APTOS = QT_COMPARECIMENTO + QT_ABSTENCOES` nas 732 linhas;
- `QT_VOTOS = QT_COMPARECIMENTO` nas 732 linhas;
- a chave fonte `(ano, tipo_eleicao, eleicao, turno, UF, município, zona, cargo, voto_em_transito)` não duplica;
- a soma normalizada por município bate com a soma de cada bloco oficial de cargo do CSV nos 92 municípios.

## Inventário Postgres por migrations

Não há contagens remotas nesta rodada. O inventário abaixo é apenas do DDL versionado/local.

| Objeto `tse_*` | Migration principal | Granularidade / observação para C2 |
|---|---|---|
| `tse_candidatos` | 002 | Candidato/ano/UF/cargo. Sem presença. |
| `tse_votacao_secao` | 002 + 035 | Votos por seção; particionada em `tse_votacao_2022`, `tse_votacao_2024`, `tse_votacao_2026`. A 035 adiciona cargo, eleição e linhagem. Não possui aptos/comparecimento/abstenções. |
| `tse_locais_votacao` | 002 | Local/seção com geografia. Sem presença. |
| `tse_perfil_eleitorado` | 002 | Perfil demográfico e `qt_eleitores`; não representa o total oficial de aptos do dia da eleição. |
| `tse_prestacao_contas` | 002 | Prestação por candidato. Fora de C2. |
| `tse_perfil_zona` | 031 | Perfil já agregado por zona/ano. Sem presença. |
| `tse_resultado_municipio_partido` | 038 | Votos oficiais por município/cargo/partido. Sem presença. |
| `tse_resumo_municipio_cargo` | 042 | Tem `comparecimento_historico`, mas a origem é `votos_validos / eleitorado`; é uma razão de votos válidos, não comparecimento oficial. |
| `tse_votos_candidato_uf_cargo` | 053 | Pré-agregação de votos por candidato/UF/cargo; a chave não contém ano. Fora da junção C2. |
| `tse_eleitores_municipio` | 054 | Pré-agregação de perfil por município; chave sem ano e soma anos. Não usar para abstenção real. |
| `tse_votos_zona_candidato` | 058, reconstruída na 066 | Estado atual do arquivo: chave por UF/cargo/ano/município/zona/candidato. É a fonte rápida dos votos, não da presença. |
| `tse_eleitores_zona` | 061, reconstrução pendente na 075 | A 061 soma todos os anos. A 075 local propõe incluir `ano_eleicao`, mas ainda usa perfil eleitoral como total de eleitores. Serve para perfil/denominador auxiliar, não para substituir `QT_APTOS`. |
| `tse_comparecimento_zona` | **079 proposta nesta C2** | Uma linha por eleição/turno/UF/município/zona; guarda os três números oficiais e a linhagem do ZIP. Não aplicada. |

Ausências importantes:

- não existe migration criando `tse_detalhe_zona`;
- não existe migration criando `tse_votacao_zona`;
- `scripts/process_rj.py` e `scripts/process_all_tse.py` geram SQL para esses nomes órfãos;
- antes da 079, nenhum objeto `tse_*` versionado armazena `QT_APTOS`, `QT_COMPARECIMENTO` e `QT_ABSTENCOES` do dataset correto.

## Inventário do SQLite local

Banco aberto em modo `mode=ro&immutable=1`:
`C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\radar_eleitoral.db` (1.027.289.088 bytes).

| Tabela | Linhas | Colunas relevantes | Cobertura |
|---|---:|---|---|
| `candidatos` | 102.382 | ano, UF, candidato, partido, cargo, votos nominais | RJ/SP 2022 e 2024 |
| `votacao_secao` | 6.727.878 | ano, UF, município, zona, seção, candidato/votável, partido, `qt_votos`, cargo | RJ/SP 2022 e 2024; **sem turno, aptos, comparecimento ou abstenções** |
| `locais_votacao` | 187.895 | UF, município, zona, local e coordenadas | RJ: 92 municípios/183 zonas; SP: 645/779 |
| `perfil_eleitorado` | 2.672.207 | ano, UF, município, zona, seção, faixa, escolaridade, gênero, `qt_eleitores` | RJ/SP 2022 e 2024 |

Recorte RJ/2022:

| Tabela | Linhas | Municípios | Zonas município/zona | Soma principal |
|---|---:|---:|---:|---:|
| `votacao_secao` | 957.456 | 92 | 183 | 100.828.710 votos somados entre cargos/turnos/registros |
| `perfil_eleitorado` | 201.977 | 92 | 183 | 12.827.296 eleitores de perfil |

Comparação do perfil SQLite com `QT_APTOS` oficial:

- junção por `(cd_municipio, nr_zona)`: 183/183;
- perfil 2022: 12.827.296;
- aptos oficiais do detalhe de votação: 12.809.126;
- diferença: +18.170 no perfil;
- 0/183 zonas têm igualdade exata; diferenças por zona vão de -900 a +625.

Conclusão: `tse_perfil_eleitorado`/`tse_eleitores_zona` dão cobertura territorial, mas não podem calcular abstenção oficial por subtração.

## ETLs relevantes

| Arquivo | Situação para C2 |
|---|---|
| `scripts/download_tse.py` | Já contém a URL pública correta de `detalhe_votacao_munzona_2022.zip` e aponta para `D:\PROJETO RADAR ELEITORAL`. Download desnecessário nesta rodada. |
| `scripts/process_rj.py` | Já lê `QT_APTOS`, `QT_COMPARECIMENTO`, `QT_ABSTENCOES` e exclui trânsito, mas emite INSERTs sem upsert/checksum para `tse_detalhe_zona`, tabela não criada por migration. Mantém quatro linhas repetidas por zona/cargo. |
| `scripts/process_all_tse.py` | Mesmo padrão para SP e tabela órfã `tse_detalhe_zona`; não é o loader alvo do RJ. |
| `radar_download_e_importar.py` | Monta o SQLite de candidatos/votação/perfil/locais; não baixa nem mapeia `detalhe_votacao_munzona`. |
| `app/scripts/importar_tse.py` | Loader atual do Postgres para candidatos/locais/perfil/votação por seção. Não possui transformação de comparecimento/abstenção. |
| `scripts/import_votacao_sqlite_dedup.py` | Loader interino de votos por candidato/cargo. O próprio contrato registra ausência de turno/seção no SQLite; não serve para presença. |
| `scripts/import_tse_comparecimento_rj_2022.py` | **Novo C2**. Dry-run por padrão; lê o ZIP local, valida 92/183, colapsa 732→183, valida agregados municipais por cargo, calcula SHA-256 e só acessa/grava o banco com `--commit`. Não executado nesta rodada. |

## Tabela-alvo proposta

Arquivo: `app/supabase/migrations/079_tse_comparecimento_zona_real.sql`.

Chave:

```text
(ano_eleicao, cd_eleicao, nr_turno, sg_uf,
 cd_municipio, nr_zona, st_voto_em_transito)
```

Medidas factuais:

```text
qt_aptos
qt_comparecimento
qt_abstencoes
qt_secoes_principais
qt_secoes_agregadas
qt_secoes_nao_instaladas
qt_total_secoes
qt_eleitores_secoes_nao_instaladas
```

A migration inclui checks não negativos, identidade exata de aptos, índice da junção, array `cargos_origem` e linhagem (`arquivo_origem`, SHA-256, datas TSE). Habilita RLS, mas não cria policy/grant/function/view, conforme a regra canônica. Não foi aplicada.

## Mapeamento de junção

### Com `tse_eleitores_zona` (a “resumo_eleitores_zona” das migrations 061/075)

```sql
left join public.tse_comparecimento_zona ca
  on ca.sg_uf = ez.sg_uf
 and ca.ano_eleicao = ez.ano_eleicao
 and ca.cd_municipio = ez.cd_municipio
 and ca.nr_zona = ez.nr_zona
 and ca.cd_eleicao = 546
 and ca.nr_turno = 1
 and ca.st_voto_em_transito = false
```

Cobertura local comprovada: 183/183 chaves RJ/2022. Para o G1, `total_eleitores` factual do evento deve ser `ca.qt_aptos`; `ez.total_eleitores` permanece apenas como perfil/checagem auxiliar.

### Com `tse_votos_zona_candidato`

```sql
left join public.tse_comparecimento_zona ca
  on ca.sg_uf = vz.sg_uf
 and ca.ano_eleicao = vz.ano_eleicao
 and ca.cd_municipio = vz.cd_municipio
 and ca.nr_zona = vz.nr_zona
 and ca.cd_eleicao = 546
 and ca.nr_turno = 1
 and ca.st_voto_em_transito = false
```

`tse_votos_zona_candidato.cd_cargo` continua filtrando o universo de votos do candidato/partido/espectro. A presença não deve ser somada por cargo: ela vem diretamente de `ca.qt_comparecimento` e `ca.qt_abstencoes`.

### Agregado municipal de sanidade

```sql
select
  cd_municipio,
  sum(qt_aptos) as qt_aptos,
  sum(qt_comparecimento) as qt_comparecimento,
  sum(qt_abstencoes) as qt_abstencoes
from public.tse_comparecimento_zona
where sg_uf = 'RJ'
  and ano_eleicao = 2022
  and cd_eleicao = 546
  and nr_turno = 1
  and st_voto_em_transito = false
group by cd_municipio
order by cd_municipio;
```

O loader valida esse agregado contra cada um dos quatro blocos oficiais de cargo do próprio CSV antes de permitir `--commit`.

## Execução para o Theo

1. Revisar a 079. Só depois aplicar a migration no Supabase e rodar `get_advisors`.
2. Validar localmente e gerar o agregado municipal (não acessa banco):

```powershell
py scripts/import_tse_comparecimento_rj_2022.py `
  --audit-csv "D:\PROJETO RADAR ELEITORAL\c2_comparecimento_rj_2022_municipios.csv"
```

3. Depois da migration aplicada, carregar com credencial fora do repo:

```powershell
$env:RADAR_DB_URL = "<connection string do Radar>"
py scripts/import_tse_comparecimento_rj_2022.py --commit
```

4. Confirmar 183 linhas, 92 municípios e os totais estaduais acima. Só então recalcular/comparar scores.

## O que o Grok precisa saber para o G1

1. A migration 075 local não é a fonte final de presença: ela usa `votos_total` e `tse_eleitores_zona`; o dado oficial exato agora tem alvo próprio na 079.
2. Reescrever `fn_zonas_com_votacao` para retornar `qt_aptos`, `qt_comparecimento` e `qt_abstencoes` de `tse_comparecimento_zona`, com ano 2022, eleição 546, turno 1 e trânsito falso para o Beny/RJ/Deputado Federal.
3. Não calcular abstenção como `perfil - votos` e não usar 80/20. Se a linha factual faltar, retornar ausência explícita e redistribuir peso; não estimar silenciosamente.
4. Manter votos por cargo/ano em `tse_votos_zona_candidato`, mas presença independente de cargo para evitar multiplicação 4×.
5. Atualizar a fonte explicativa para `TSE detalhe_votacao_munzona 2022`, idealmente com o SHA-256 acima.
6. A junção territorial está fechada localmente em 183/183 zonas e 92/92 municípios; qualquer perda no banco após a carga é bug de ETL/junção, não ausência do TSE.
7. O comparativo antes × depois dos 92 municípios só pode ser produzido após Theo aplicar 079, carregar as 183 linhas e o Grok ajustar a função. Nada foi aplicado ou recalculado nesta C2.

