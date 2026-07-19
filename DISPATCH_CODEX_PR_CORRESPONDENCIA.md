# CODEX DISPATCH — Popular municipios_correspondencia para PR

## Contexto

Hoje (18/07) corrigimos pro RJ o bug de nomes de município quebrados (varrer-noticias "Maricá" sempre, ranking mostrando "Município 59056", mapa ideológico sem nome). A raiz sempre foi a mesma: `municipios_correspondencia` (tabela que traduz `cd_municipio_tse` → `nm_municipio`/`cd_municipio_ibge`) estava vazia ou incompleta pra aquela UF.

**Achado agora ao validar se RJ/PR estão prontos pra abrir SP:** `municipios_correspondencia` tem **92 linhas pra RJ e ZERO linhas pra PR**. PR tem toda a pré-agregação de votos completa (399 municípios, todos os cargos, M-066) mas nenhum mapeamento de nome — ou seja, qualquer campanha no Paraná hoje reproduziria o MESMO bug que corrigimos pro Beny.

## Tarefa

1. Descobrir como a tabela `municipios_correspondencia` foi populada pro RJ (deve ter script ou processo em `app/scripts/`, procure por "correspondencia" ou "cd_municipio_tse").
2. Replicar o mesmo processo pra PR. Fonte de nomes: `ibge_municipios` (tem `nm_municipio`, `sg_uf`, `cd_municipio_ibge`) cruzado com `tse_candidatos` ou `tse_votacao_secao` (tem `cd_municipio` TSE + `nm_municipio` na própria linha, conferir). Pode ser necessário usar uma tabela de correspondência TSE↔IBGE pública (o RJ provavelmente já usou uma).
3. Validar: `SELECT count(*) FROM municipios_correspondencia WHERE sg_uf='PR'` deve retornar 399 (mesma cobertura de `tse_votos_zona_candidato`).
4. Registrar a migration/script no `HANDOFF_AGENTES.md` seguindo o padrão do dia (numeração sequencial, motivo, validação).
5. Reportar com evidência (query de contagem antes/depois).

## Regras do projeto

- Nenhum grant/policy sem "executa" explícito do Theo — mas isso aqui é só INSERT de dado público (nomes de município), não mexe em RLS/grants, pode prosseguir.
- Não mexer em SP (regra 1 do CLAUDE.md, ainda em pausa).
- Usar `py` (não `python`) se for script Python.

Reporte quando terminar.
