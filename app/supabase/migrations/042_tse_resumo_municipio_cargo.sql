-- Tabela resumida para consultas rápidas do Radar Eleitoral.
-- Evita recalcular a view territorial pesada em tempo de resposta.

CREATE TABLE IF NOT EXISTS tse_resumo_municipio_cargo (
  sg_uf CHAR(2) NOT NULL,
  cd_municipio INT NOT NULL,
  nm_municipio VARCHAR(200) NOT NULL,
  ano_eleicao SMALLINT NOT NULL,
  cd_cargo SMALLINT NOT NULL,
  ds_cargo VARCHAR(50) NOT NULL,
  eleitorado BIGINT,
  votos_validos BIGINT NOT NULL DEFAULT 0,
  volume_historico_bloco BIGINT NOT NULL DEFAULT 0,
  share_historico_bloco NUMERIC(10,2) NOT NULL DEFAULT 0,
  comparecimento_historico NUMERIC(10,1) NOT NULL DEFAULT 0,
  ranking_volume_historico INT NOT NULL DEFAULT 0,
  ranking_share_historico INT NOT NULL DEFAULT 0,
  fonte TEXT NOT NULL DEFAULT 'historico_tse',
  data_atualizacao SMALLINT NOT NULL,
  status_dados TEXT NOT NULL DEFAULT 'validado_por_cargo',
  PRIMARY KEY (sg_uf, cd_municipio, ano_eleicao, cd_cargo)
);

CREATE INDEX IF NOT EXISTS idx_tse_resumo_lookup
  ON tse_resumo_municipio_cargo (sg_uf, ano_eleicao, cd_cargo, ranking_volume_historico, ranking_share_historico);

INSERT INTO tse_resumo_municipio_cargo (
  sg_uf, cd_municipio, nm_municipio, ano_eleicao, cd_cargo, ds_cargo,
  eleitorado, votos_validos, volume_historico_bloco, share_historico_bloco,
  comparecimento_historico, ranking_volume_historico, ranking_share_historico,
  fonte, data_atualizacao, status_dados
)
SELECT
  v.sg_uf,
  v.cd_municipio,
  v.municipio_nome,
  v.ano_eleicao,
  v.cd_cargo,
  v.ds_cargo,
  v.eleitorado,
  v.votos_validos,
  v.volume_historico_bloco,
  v.share_historico_bloco,
  v.comparecimento_historico,
  v.ranking_volume_historico,
  v.ranking_share_historico,
  v.fonte,
  v.data_atualizacao,
  v.status_dados
FROM vw_diretor_territorial_eleitoral v
ON CONFLICT (sg_uf, cd_municipio, ano_eleicao, cd_cargo) DO UPDATE
SET
  nm_municipio = EXCLUDED.nm_municipio,
  eleitorado = EXCLUDED.eleitorado,
  votos_validos = EXCLUDED.votos_validos,
  volume_historico_bloco = EXCLUDED.volume_historico_bloco,
  share_historico_bloco = EXCLUDED.share_historico_bloco,
  comparecimento_historico = EXCLUDED.comparecimento_historico,
  ranking_volume_historico = EXCLUDED.ranking_volume_historico,
  ranking_share_historico = EXCLUDED.ranking_share_historico,
  fonte = EXCLUDED.fonte,
  data_atualizacao = EXCLUDED.data_atualizacao,
  status_dados = EXCLUDED.status_dados;
