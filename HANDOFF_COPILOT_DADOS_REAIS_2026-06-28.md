# HANDOFF RADAR ELEITORAL - COPILOT COM DADOS REAIS

Data: 2026-06-28
Workspace: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`
App: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app`
Dominio de producao: `https://radareleitoral.ia.br`
Projeto Supabase: `oshiovjmopuyrxzborli`

## Objetivo desta etapa

Eliminar respostas genericas no `copilot`, garantir uso do roteador real do Radar e publicar a correcao em producao.

## O que ja foi implementado antes deste handoff

### 1. Coletor social seguro

Arquivos:
- `app/scripts/coletar_intel_social.py`
- `app/scripts/.env.example`

Resumo:
- remove segredos hardcoded
- usa variaveis de ambiente
- classifica com Gemini
- grava via Supabase REST

### 2. Roteador interno de comandos do Radar

Arquivos:
- `app/supabase/functions/radar-command-router/index.ts`
- `app/src/lib/radarCommand.ts`
- `app/supabase/migrations/037_diretor_ia_audit.sql`
- `app/supabase/config.toml`
- `app/scripts/deploy-edge-functions.ps1`
- `app/scripts/verify-edge-functions.ps1`

Resumo:
- o frontend chama `supabase.functions.invoke("radar-command-router")`
- o roteador classifica a intencao
- escolhe executor
- cruza cobertura real
- responde em markdown
- grava auditoria em:
  - `diretor_ia_queries`
  - `diretor_ia_query_sources`
  - `diretor_ia_responses`

## Problema encontrado nesta fase

O `copilot` ainda aparentava comportamento antigo:
- resposta generica
- JSON cru aparecendo na tela
- indicios de fluxo residual do caminho antigo

Durante a correcao foi identificado um segundo problema grave:
- `app/src/routes/index.tsx` estava corrompido com texto colado de conversa do Manus dentro do codigo
- isso quebrava o build do frontend inteiro

## Correcoes aplicadas nesta fase

### 1. Copilot limpo e ligado so ao roteador real

Arquivo:
- `app/src/routes/copilot/index.tsx`

Foi feito:
- reescrita da tela para manter apenas o fluxo real
- envio direto para `invokeRadarCommand(...)`
- remocao de codigo morto do prompt antigo
- remocao de qualquer resquicio do fluxo generico anterior
- mensagens visuais atualizadas para refletir:
  - roteamento da intencao
  - cruzamento com bases reais
  - indisponibilidade honesta quando backend falhar

### 2. Estado de indisponibilidade endurecido

Arquivo:
- `app/src/components/ui/AIServiceUnavailableState.tsx`

Foi feito:
- mantido o principio de nao inventar respostas
- ampliada a heuristica de erro para capturar falhas do backend/Edge Function
- tela continua sem fallback fake

### 3. Home recuperada para destravar o deploy

Arquivo:
- `app/src/routes/index.tsx`

Foi feito:
- recriada uma landing limpa e estavel
- removida a contaminacao de texto fora do codigo
- mantidos acessos essenciais:
  - `/login`
  - `/copilot`
  - `/warroom`
- mantidos botoes de checkout com abertura direta quando houver links configurados

## Validacoes executadas

### Build local

Comando:
`npm run build`

Status:
- OK

Observacao:
- houve warning de chunk grande, mas o build concluiu com sucesso

### Deploy producao

Comando:
`npx vercel deploy --prod --yes`

Status:
- OK

Alias confirmado:
- `https://radareleitoral.ia.br`

### Verificacoes web

Resultados:
- `https://radareleitoral.ia.br/` respondeu `200`
- `https://radareleitoral.ia.br/copilot/` respondeu `200`
- o bundle novo nao contem:
  - `analise_redes`
  - `plano_sugerido`
  - `Manus`
  - `fullPrompt`

## Estado atual do produto

### O que esta pronto

- `copilot` usa o roteador real
- frontend publicado em producao
- build funcionando
- respostas fake removidas da interface
- home recomposta para nao quebrar deploy

### O que ainda depende do ambiente/dados

O sistema agora esta preparado para responder com dados reais, mas a qualidade da resposta ainda depende de:
- campanha correta ativa
- tabelas com cobertura real para essa campanha
- analytics conectados quando o pedido exigir camada digital
- Edge Function e segredos do Supabase continuarem ativos

Se faltar base suficiente, o comportamento esperado agora e:
- informar cobertura parcial ou indisponibilidade
- nao inventar resposta

## Arquivos principais desta etapa

- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\copilot\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\components\ui\AIServiceUnavailableState.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\lib\radarCommand.ts`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\supabase\functions\radar-command-router\index.ts`

## Proximo passo recomendado para outro agente

Objetivo: validar na pratica uma pergunta real dentro do `copilot` com campanha autenticada.

Checklist:
- abrir o app logado
- acessar `/copilot`
- fazer uma pergunta territorial real, por exemplo:
  - `Onde estao os votos mais fortes da campanha em SP?`
- confirmar se a resposta veio em markdown estruturado
- confirmar se o conteudo cita cobertura real e nao linguagem generica
- se ainda houver genericidade:
  - inspecionar a resposta JSON retornada pela Edge Function
  - verificar cobertura real nas views e tabelas consultadas pelo roteador
  - identificar se o problema esta no executor, nos dados, ou no prompt de composicao

## Comandos uteis

Build:
`npm run build`

Deploy:
`npx vercel deploy --prod --yes`

Verificar texto residual no codigo:
`Select-String -Path 'C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\**\*.ts*' -Pattern 'analise_redes|plano_sugerido|Manus|fullPrompt'`

## Observacao importante

Neste workspace, o `.git` da raiz esta inconsistente para uso imediato via CLI. O trabalho foi conduzido diretamente nos arquivos e validado por build e deploy.
