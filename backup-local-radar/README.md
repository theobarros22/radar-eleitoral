# Radar local: recuperação parcial do painel

Esta pasta preserva arquivos do painel Electron encontrados em `C:\RadarEleitoral\painel`, copiados em 10/11/2026. É uma implementação diferente da aplicação web deste repositório; ela não a substitui.

Inclui o HTML principal, o processo Electron, o cliente do motor, imagens usadas pelo painel e quatro testes existentes. A cópia preserva dados e nomes que já constavam na interface: manter este repositório privado e revisar antes de qualquer divulgação.

Não inclui banco de dados, dumps, PostgreSQL, PostgREST, configurações de conexão, credenciais, planos de campanha, dependências instaladas ou todos os arquivos históricos. Não é uma cópia completa nem demonstra recuperação funcional. Preserve os originais e backups até verificar um backup separado e testar a restauração completa.

Em `motor-sql/` estão cópias de scripts SQL do motor local, preservadas como referência histórica, incluindo scripts de alteração e rollback. Eles não foram aplicados nem validados quanto à compatibilidade com o banco atual. `dados_motor_completo.sql` foi excluído desta cópia: é um arquivo de dados de aproximadamente 148 MB e exige armazenamento apropriado e revisão de conteúdo.

Os testes `test_frontend_contract.js`, `test_inline_scripts.js`, `test_main_startup.js` e `test_candidate_isolation.js` passaram em Node na cópia. Não foram realizados teste visual, teste de banco ou validação integrada com dados reais. Não execute scripts SQL ou migrações sem verificar o ambiente e obter autorização apropriada.
