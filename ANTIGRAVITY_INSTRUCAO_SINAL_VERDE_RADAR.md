# ANTIGRAVITY — IMPLEMENTAR RADAR NA PÁGINA OFICIAL DO SINAL VERDE

## Objetivo

Portar a seção comercial do Radar Eleitoral, já validada na cópia dev, para o projeto oficial do Sinal Verde.

## Regra de segurança

- Não publicar em produção antes da aprovação visual de Theo Barros.
- Criar branch ou checkpoint antes de alterar o projeto oficial.
- Não copiar `node_modules`, `dist`, `.env`, `.env.local`, `.vercel` ou credenciais.
- Não alterar autenticação, Supabase, portal, área administrativa ou APIs do Sinal Verde.

## Origem validada

Projeto dev:

`C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\sinal-verde-dev-server`

Arquivos com as alterações:

- `src/components/Header.tsx`
- `src/routes/index.tsx`
- `public/radar-eleitoral-logo-oficial.png`

## Destino oficial

Projeto Sinal Verde:

`C:\Users\Theo Barros\Claude\Projects\Designer Eleitoral\bright-program-pal`

## Alterações obrigatórias

### 1. Menu principal

Adicionar link `Radar Eleitoral` apontando para `#radar-eleitoral`.

### 2. Seção Ecossistema Sinal Verde

Inserir após o bloco “Como funciona” e antes de legislação/planos:

- Título: `Compliance protege a campanha. Inteligência mostra onde agir.`
- Apresentação do Radar Eleitoral IA.
- Benefícios comerciais.
- Demonstração visual dos índices IOC, IAT e CVP.
- CTA para `https://radareleitoral.ia.br`.
- CTA WhatsApp para solução integrada Sinal Verde + Radar Eleitoral.
- Logo oficial do Radar.

### 3. Responsividade

Validar desktop, tablet e celular.

## Processo obrigatório

1. Comparar os três arquivos de origem com os arquivos oficiais.
2. Portar somente o bloco do Radar e o link do menu.
3. Executar build do projeto oficial.
4. Levantar servidor dev em porta livre.
5. Validar:
   - navegação do menu;
   - seção do Radar;
   - CTAs;
   - logo;
   - responsividade;
   - ausência de erros no console.
6. Enviar capturas desktop e celular para aprovação.
7. Publicar somente após autorização expressa de Theo Barros.

## Critérios de aceite

- Site original do Sinal Verde permanece funcional.
- Nenhuma função existente é removida ou alterada.
- Link do menu leva à seção do Radar.
- CTA abre `https://radareleitoral.ia.br`.
- CTA integrado abre o WhatsApp correto.
- Build finaliza sem erro.
- Nenhum segredo entra no código ou no Git.

## Referência do checkpoint

`C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\CHECKPOINT_27_SINAL_VERDE_CROSS_SELL_DEV.md`

