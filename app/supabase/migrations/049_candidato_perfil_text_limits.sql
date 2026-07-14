-- Amplia campos textuais usados pela varredura semantica do candidato.
-- A IA pode gerar rotulos compostos; varchar curto quebra a gravacao.

alter table if exists public.candidato_perfil
  alter column arquetipo type text,
  alter column tom_comunicacao type text,
  alter column resumo_executivo type text,
  alter column espectro_ideologico type text,
  alter column modelo_ia type text;
