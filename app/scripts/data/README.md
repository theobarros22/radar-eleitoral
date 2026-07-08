# Scripts de dados — Radar Eleitoral

Pipeline de importacao e validacao dos dados abertos do TSE. Todos os scripts leem a
conexao de `DATABASE_URL` (env var ou `.env` neste diretorio — ver `.env.example`).
**Nunca** hardcodar credencial.

| Script | O que faz |
|---|---|
| `importar_tse.py --ufs RJ SP --anos 2022 2024` | Baixa e importa candidatos, locais de votacao, perfil do eleitorado e votacao por secao direto do CDN do TSE. Idempotente por UF+ano (limpa antes de inserir). |
| `golden_queries.py --uf RJ [--refresh-mvs]` | Gate de qualidade pos-importacao: votos negativos, zonas orfas, somas por ano, candidatos duplicados. Sai com codigo 1 se algo falhar. |
| `sync_news.py` | Google News RSS por campanha ativa → `noticias_monitoramento` (dedup por URL). Precursor da edge function agendada. |
| `dump_backup.py --out <dir>` | Exporta as tabelas TSE para CSV (backup local). |

Dependencias: `pip install psycopg2-binary requests feedparser beautifulsoup4`

## Fluxo padrao para adicionar uma UF

```bash
python importar_tse.py --ufs XX --anos 2022 2024
python golden_queries.py --uf XX --refresh-mvs
```

Uma UF so e considerada disponivel no produto depois de golden queries verdes.
