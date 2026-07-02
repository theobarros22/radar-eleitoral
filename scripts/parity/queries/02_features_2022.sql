-- Criação de features 2022
-- Insere dados em bt_agregados_2022 filtrando 'Deputado Federal' (NORMALIZADO)
INSERT INTO bt_agregados_2022 (cd_municipio, votos_bloco, share_bloco, eleitorado, votos_validos)
SELECT 
    cd_municipio,
    SUM(votos) as votos_bloco,
    SUM(votos) / NULLIF(SUM(votos_validos), 0) as share_bloco,
    SUM(eleitorado),
    SUM(votos_validos)
FROM tse_votacao
WHERE uf = 'SP' AND ano = 2022 AND UPPER(cargo) = 'DEPUTADO FEDERAL' AND partido = 'SOLIDARIEDADE'
GROUP BY cd_municipio
ON CONFLICT (cd_municipio) DO NOTHING;
