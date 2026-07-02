-- Inventory (Cria tabelas de backtest)
CREATE TABLE IF NOT EXISTS bt_execucoes (
    id SERIAL PRIMARY KEY,
    run_date TIMESTAMPTZ DEFAULT NOW(),
    manifest_checksum VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS bt_agregados_2022 (
    cd_municipio INT,
    votos_bloco INT,
    share_bloco DECIMAL,
    eleitorado INT,
    votos_validos INT,
    UNIQUE(cd_municipio)
);

CREATE TABLE IF NOT EXISTS bt_targets_2024 (
    cd_municipio INT,
    votos_bloco INT,
    share_bloco DECIMAL,
    UNIQUE(cd_municipio)
);

CREATE TABLE IF NOT EXISTS bt_rankings (
    cd_municipio INT,
    rank_2022 INT,
    rank_2024 INT
);

CREATE TABLE IF NOT EXISTS bt_metricas (
    run_id INT,
    spearman DECIMAL,
    kendall DECIMAL,
    precision_10 DECIMAL,
    precision_20 DECIMAL,
    ndcg_20 DECIMAL
);
