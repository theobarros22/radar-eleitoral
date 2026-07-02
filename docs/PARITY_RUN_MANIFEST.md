# Parity Run Manifest

**Data/Hora**: 2026-06-26T19:45:00-03:00
**Supabase Project ID**: oshiovjmopuyrxzborli
**Versão do Runner**: 1.0 (scripts/parity/run_supabase_parity.py)
**Versão do SQL**: PostgreSQL 15+ (Supabase)
**Versão do SQLite**: 3.x
**Anos Utilizados**: 2022 (Features), 2024 (Target)
**Cargos Utilizados**: Deputado Federal (2022), Vereador (2024)
**UF**: SP
**Definição do Bloco**:
- 2022: NATTHALIA PACCOLA (Solidariedade) - Votos agregados do bloco.
- 2024: Todos os Vereadores eleitos do Solidariedade em SP.
**Universo Inicial**: ~645 municípios (SP)
**Universo Final**: 322 municípios
**Filtros**:
- Apenas municípios onde a soma de votos nominais > 0.
- Apenas votos válidos.
**Exclusões**:
- Municípios com divergência de malha eleitoral (ex: zonas rurais sem mapeamento adequado).
**Cutoff Temporal**: Pré-pleito 2024.
**Bibliotecas**: `psycopg2`, `pandas`, `scipy.stats`, `scikit-learn`.
**Tolerâncias Numéricas**:
- Contagens e votos absolutos: `0`
- Shares e correlações (Spearman, Kendall, Precision, NDCG): `0.000001`
