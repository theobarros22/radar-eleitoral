# Recuperação do Radar local

Objetivo: voltar a executar o painel Electron com o banco local. Este componente é diferente da aplicação web em `app/`.

## Fontes preservadas em 10/11/2026

- Código do painel e scripts SQL nesta branch (`backup/radar-local-20261110`).
- Cópia de arquivos e programas locais em `F:\RADAR_BACKUP_VERIFICADO_20261110\fontes-locais` (manifesto `fontes-manifesto.json`).
- Dump de 29/10/2026 em `F:\RADAR_BACKUP_VERIFICADO_20261110\radar_local_2026-10-29_220002.dump` (`verificacao.json`, SHA-256 conferido, `pg_restore --list` passou).
- Dump novo da instância recuperada em `F:\RADAR_BACKUP_VERIFICADO_20261110\radar_local_recuperado_20261110.dump` (`radar_local_recuperado_20261110.manifest.json`; 2.884.666.768 bytes; SHA-256 `c37db5071b26354795cba41966dcd987e5ff4a3eb796161f0f93869140346f7b`; `pg_restore --list` passou). Gerado após iniciar a cópia física na porta isolada 55433. Uma restauração completa desse dump ainda não foi testada.
- Cópia física do `pgdata` de 10/11/2026 em `F:\RADAR_BACKUP_VERIFICADO_20261110\pgdata-copia-fria-nao-restaurada` (`pgdata-manifesto.json`, 2.444 arquivos com SHA-256 conferido). Essa cópia foi iniciada em F: na porta isolada 55433; recuperação automática do PostgreSQL terminou e consultas de leitura retornaram 209 tabelas públicas, 6 campanhas e 36 registros de espectro. Isso ainda não valida todas as funções da aplicação.

O repositório **não contém o banco, credenciais, binários PostgreSQL/PostgREST nem dados de campanha**. Guarde o diretório F: e seus manifestos separadamente; clonar apenas este repositório não recupera os dados.

## Procedimento de restauração a validar

1. Clonar esta branch e obter uma cópia íntegra do diretório `F:\RADAR_BACKUP_VERIFICADO_20261110` ou seu sucessor. Conferir os SHA-256 dos manifestos antes de usar.
2. Preparar Windows com Node e PostgreSQL 17 compatível; restaurar os programas do diretório `fontes-locais` ou instalá-los de fonte confiável. Nunca apontar uma restauração de teste para o banco de produção.
3. Em um diretório NTFS isolado, restaurar o dump mais recente com `pg_restore` para um banco novo **ou** testar a cópia física do `pgdata` em uma porta separada. A cópia física passou por recuperação automática em 10/11/2026; conferir logs e consultar tabelas antes de utilizá-la.
4. Configurar `RADAR_MOTOR_DIR` e `RADAR_PGDATA` para os caminhos efetivos, conferir a porta do PostgREST e iniciar o painel Electron com `npm start`.
5. Validar as telas, a Seção F e consultas de campanhas. Só considerar o backup suficiente após essa verificação integrada.

Não executar scripts SQL históricos em produção sem revisão. Os dumps automáticos de 30/10 a 09/11/2026 encontrados em H: estavam com zero bytes; não são backups válidos.
