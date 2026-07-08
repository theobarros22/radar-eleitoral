# Deprecated

O script raiz `radar_download_e_importar.py` deixou de ser o ponto de entrada recomendado.

Use a copia estruturada do projeto Radar em:

- `D:\PROJETO RADAR ELEITORAL\ingest\radar_download_e_importar.py`

Motivo:

- separar ingest, parity, schema e dados do restante do workspace
- preparar o caminho para `RADAR_DB_PATH`, `RADAR_DADOS_DIR` e `RADAR_DB_URL`
- reduzir acoplamento com o workspace ativo

O arquivo antigo permanece apenas por compatibilidade temporaria.
