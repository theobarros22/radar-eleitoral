-- 060: dedup + unique index em inteligencia_territorial
-- Motivo: varrer-noticias faz INSERT simples (nao upsert) a cada execucao --
-- rodar 2x pra mesma campanha duplica as mesmas noticias. Constatado ao vivo
-- em 17/07 (Beny: 15 linhas de Marica, com titulos repetidos de 2 execucoes).

-- limpa duplicatas exatas existentes antes de criar o indice unico
-- (mantem a linha mais antiga de cada par campanha_id/url_fonte)
delete from public.inteligencia_territorial a
using public.inteligencia_territorial b
where a.campanha_id = b.campanha_id
  and a.url_fonte = b.url_fonte
  and a.url_fonte is not null
  and a.ativo and b.ativo
  and a.criado_em > b.criado_em;

create unique index if not exists uq_inteligencia_territorial_campanha_url
  on public.inteligencia_territorial (campanha_id, url_fonte)
  where ativo and url_fonte is not null;
