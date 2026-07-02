# CHECKPOINT 08 — Campanha Ativa Real

Data: 2026-06-14

## Concluído

- Removida campanha fixa da sidebar.
- Campanhas carregadas pelo usuário autenticado via Supabase/RLS.
- Seletor persistente de campanha ativa.
- Troca da campanha atualiza Dashboard, Mapa, Performance e War Room.
- Configurações agora permite criar e ativar campanha.
- Município base incluído no cadastro.
- Varredura territorial usa município base e UF da campanha selecionada.
- Estado vazio orienta o operador a configurar a primeira campanha.
- TypeScript, build e bundle de segurança aprovados.

## Antigravity deve executar

1. Sincronizar com `D:\PROJETO RADAR ELEITORAL`.
2. Confirmar que a coluna `nm_municipio_base` existe em `campanhas`.
3. Publicar novo deploy no projeto Vercel `radar-eleitoral`.
4. Testar criação e troca entre duas campanhas.
5. Confirmar isolamento RLS entre usuários.
