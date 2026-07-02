-- Extensão do SQLite Target 2024
-- Simulação da agregação para as tabelas bt_targets_2024
-- Considera apenas eleição 2024 (vereador) em SP para o partido alvo (Solidariedade)
INSERT INTO bt_targets_2024 (cd_municipio, votos_bloco, share_bloco)
SELECT 
    cd_municipio,
    SUM(votos) as votos_bloco,
    SUM(votos) / NULLIF((SELECT SUM(votos_validos) FROM tse_votacao WHERE uf='SP' AND ano=2024 AND cargo='VEREADOR'), 0)
FROM tse_votacao
WHERE uf = 'SP' AND ano = 2024 AND cargo = 'VEREADOR' AND partido = 'SOLIDARIEDADE'
GROUP BY cd_municipio
ON CONFLICT (cd_municipio) DO NOTHING;
