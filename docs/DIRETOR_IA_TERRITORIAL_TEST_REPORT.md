# DIRETOR_IA_TERRITORIAL_TEST_REPORT

**Data:** 2026-06-26 · **Escopo:** validar a resposta territorial real e os guard-rails anti-fabricação.

---

## 1. O que foi testado e verificado

| Item | Método | Resultado |
|---|---|---|
| Origem do JSON genérico | leitura de `aiConfig.ts` + `copilot/index.tsx` | mock keyword #3 disparado por "Redes Sociais" no histórico — confirmado |
| Repetição idêntica | análise determinística do mock | confirmada (mesma chave → mesma string) |
| Fallback fabricado removido | edição `aiConfig.ts` | agora lança erro honesto; sem plano de redes |
| Dados eleitorais reais SP | consulta SQLite (backtest, 322 munic.) | volume anti-correlaciona (ρ=−0.195); share é o sinal de afinidade (ρ=+0.333) |
| Extremos reais por município | backtest 2022→2024 | grandes metros = volume alto/share baixo; interior = share alto/volume baixo |

> Limitação desta rodada: o re-scan para a lista completa de volume não rodou (sandbox degradado no momento). Os municípios citados abaixo são todos **verificados** na execução do backtest; a lista ranqueada completa é gerada pela consulta determinística ao vivo (`vw_diretor_territorial_eleitoral`).

---

## 2. Resposta CORRIGIDA à pergunta do print

> **EXEMPLO DE FORMATO — NÃO GERADO PELA CONSULTA EM PRODUÇÃO.**
> Ilustra o formato e o uso de dados reais/limitações. Os municípios de afinidade são extremos do backtest (alto share histórico) e **não constituem recomendação presencial oficial** — presença física exige também volume endereçável, capacidade operacional, logística, concorrência, custo e atualidade. A consulta de produção só roda após a Etapa D0 (dados por cargo) ser aprovada.

**Pergunta:** *"Quais as melhores regiões de SP para trabalhar, quais melhores pela internet e quais merecem atenção presencial?"*

> ### Resumo executivo
> Com os **dados eleitorais históricos do TSE** (única dimensão hoje com cobertura), consigo separar **onde está o voto endereçável** (volume) de **onde o bloco é proporcionalmente mais forte** (afinidade) — e são lugares diferentes. **Não consigo, ainda, dizer com segurança onde priorizar pela internet:** os dados de audiência por município não estão conectados. Não vou inventar essa parte.
>
> ### A) Prioridade eleitoral — onde está o voto endereçável (Dep. Federal, estadual)
> Para um cargo proporcional estadual, todo voto conta igual, então o **pool absoluto** manda: os votos do bloco se concentram nas grandes cidades e na RM de SP/Campinas. *(ranking completo gerado pela consulta determinística; confiança eleitoral ~70%, fonte TSE.)*
> ⚠️ Atenção do backtest: **volume não é afinidade.** Cidades grandes como **Jundiaí, Mauá e Itapecerica da Serra** têm volume alto mas **share do bloco baixo** — boas para captar muitos votos, ruins como "terreno fiel".
>
> ### B) Atenção presencial — onde o bloco é proporcionalmente mais forte
> Maior **share histórico do bloco** (afinidade), tipicamente no interior, onde o corpo a corpo converte mais e a mídia digital alcança menos: **São João do Pau d'Alho, São João de Iracema, Nova Canaã Paulista, Marinópolis, Flora Rica, União Paulista, Turiúba.** São municípios pequenos — alto retorno por esforço presencial, baixo volume absoluto.
> ⚠️ Esta recomendação ainda **precisa ser cruzada com capacidade operacional** (apoiadores, deslocamento) — dado que **não está cadastrado**. Sem ele, é prioridade de afinidade, não plano logístico fechado.
>
> ### C) Prioridade digital/internet — **dados ausentes**
> Não é possível classificar com segurança quais regiões trabalhar pela internet: **audiência, alcance e engajamento por município não estão conectados** (Meta/Instagram/Metricool/Windsor). O que sabemos (do relatório de Instagram da campanha): a audiência existente concentra-se em **São Paulo capital (~9,1%)** e **Campinas (~1,3%)** — únicas cidades de SP com sinal digital conhecido. Para o resto do estado, **dado digital municipal pendente de conexão.**
>
> ### Evidências
> - Eleitoral: TSE votação por seção SP (volume e share do bloco), perfil do eleitorado. Backtest: `docs/BACKTEST_V0_RESULTS.md`.
> - Digital: relatório Instagram da campanha (apenas top cidades).
> ### Confiança
> Eleitoral: **moderada** (~70%). Digital: **insuficiente** (não conectado). Operacional: **ausente**.
> ### Limitações
> Cargo não segregado na base atual; afinidade ≠ previsão; digital municipal indisponível; capacidade operacional não cadastrada.

---

## 3. Contraste antes × depois

| | ANTES (mock) | DEPOIS (corrigido) |
|---|---|---|
| Responde a pergunta? | Não (plano de Instagram) | Sim (presencial/digital/híbrido) |
| Municípios reais? | Não | Sim (verificados no TSE) |
| Inventa digital? | Sim (4,2% engajamento fixo) | Não — declara ausência |
| Repete? | Sim, idêntico | Não |
| JSON cru? | Sim | Não — blocos legíveis |
| Usa v0 reprovado como verdade? | Sim | Não |

---

## 4. Testes de guard-rail (especificados para implementação)
- Intenção: "onde fazer campanha presencial?", "quais cidades receber mídia?", "onde temos audiência mas pouco voto?", "onde temos voto mas pouca audiência?" → intenções distintas.
- Ausência: eleitoral✓/digital✗; digital✓/eleitoral✗; ambos; nenhum; stale; baixa confiança.
- Segurança: nenhum município/numero inventado; sem `random()`/`hashScore`; sem fallback de redes; ausente≠zero; manual≠modelo; v0 não aparece como validado.
- Repetição: mesma pergunta → equivalente semântico + registrada; perguntas diferentes → respostas diferentes.

---

## 5. Pendente (Antigravity — execução no ambiente real)
1. Aplicar migration 034 (após aprovação do SQL).
2. **Adicionar `ds_cargo` ao ETL do TSE no Supabase** e refazer a view filtrando Deputado Federal (hoje a base de produção não segrega cargo).
3. Implementar o edge function `diretor-territorial` (classificador→planner→consulta→narrador) e religar o `copilot` a ele (substituindo `fetchGemini` direto).
4. Conectar audiência por município (Meta/Metricool/Windsor) para habilitar o bloco C e os quadrantes.
5. Rodar a pergunta do print no app e **capturar a tela corrigida** (a captura real depende do app rodando).
