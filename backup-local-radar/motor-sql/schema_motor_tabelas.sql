-- ============================================================
-- BACKUP DO MOTOR — RADAR ELEITORAL (oshiovjmopuyrxzborli)
-- Estrutura de TODAS as tabelas do schema public (109 tabelas)
-- Colunas + PK/FK/UNIQUE/CHECK + indices
-- Tabelas TSE brutas (>50MB) marcadas: estrutura incluida, dados NAO (backup separado)
-- ============================================================

-- ---------- _audit_scores_beny_pre_075 ----------
CREATE TABLE public._audit_scores_beny_pre_075 (
  id uuid,
  campanha_id uuid,
  cd_municipio integer,
  sg_uf character(2),
  nr_zona smallint,
  ioc numeric(5,2),
  iat numeric(5,2),
  cvp numeric(10,2),
  risco numeric(5,2),
  concorrencia numeric(5,2),
  score_prioridade numeric(5,2),
  classificacao character varying(20),
  explicacao jsonb,
  componentes jsonb,
  modelo_versao character varying(20),
  calculado_em timestamp with time zone
);

-- ---------- _audit_scores_beny_pre_080 ----------
CREATE TABLE public._audit_scores_beny_pre_080 (
  id uuid,
  campanha_id uuid,
  cd_municipio integer,
  sg_uf character(2),
  nr_zona smallint,
  ioc numeric(5,2),
  iat numeric(5,2),
  cvp numeric(10,2),
  risco numeric(5,2),
  concorrencia numeric(5,2),
  score_prioridade numeric(5,2),
  classificacao character varying(20),
  explicacao jsonb,
  componentes jsonb,
  modelo_versao character varying(20),
  calculado_em timestamp with time zone
);

-- ---------- access_activation_attempts ----------
CREATE TABLE public.access_activation_attempts (
  id bigint NOT NULL,
  ip text,
  email text,
  success boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.access_activation_attempts ADD CONSTRAINT access_activation_attempts_pkey PRIMARY KEY (id);
CREATE INDEX idx_activation_attempts_ip ON public.access_activation_attempts USING btree (ip, created_at DESC);

-- ---------- access_keys ----------
CREATE TABLE public.access_keys (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code_hash text NOT NULL,
  email text,
  product text NOT NULL DEFAULT 'radar_eleitoral'::text,
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + '7 days'::interval),
  used_at timestamp with time zone,
  used_by uuid,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  campaign_id uuid,
  role text NOT NULL DEFAULT 'admin'::text
);
ALTER TABLE public.access_keys ADD CONSTRAINT access_keys_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE SET NULL;
ALTER TABLE public.access_keys ADD CONSTRAINT access_keys_used_by_fkey FOREIGN KEY (used_by) REFERENCES auth.users(id);
ALTER TABLE public.access_keys ADD CONSTRAINT access_keys_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.access_keys ADD CONSTRAINT access_keys_pkey PRIMARY KEY (id);
ALTER TABLE public.access_keys ADD CONSTRAINT access_keys_code_hash_key UNIQUE (code_hash);
CREATE INDEX idx_access_keys_valid ON public.access_keys USING btree (code_hash, expires_at) WHERE (used_at IS NULL);

-- ---------- account_plans ----------
CREATE TABLE public.account_plans (
  user_id uuid NOT NULL,
  plan_code text NOT NULL DEFAULT 'starter'::text,
  limits jsonb NOT NULL DEFAULT '{"reports": 100, "news_scans": 30, "ai_requests": 500, "score_recalculations": 200}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  license_starts_at timestamp with time zone,
  license_ends_at timestamp with time zone
);
ALTER TABLE public.account_plans ADD CONSTRAINT account_plans_plan_code_check CHECK ((plan_code = ANY (ARRAY['starter'::text, 'pro'::text, 'enterprise'::text, 'diagnostico_express'::text, 'radar_starter'::text, 'radar_campanha'::text, 'war_room'::text])));
ALTER TABLE public.account_plans ADD CONSTRAINT account_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.account_plans ADD CONSTRAINT account_plans_pkey PRIMARY KEY (user_id);

-- ---------- account_usage_alerts ----------
CREATE TABLE public.account_usage_alerts (
  id bigint NOT NULL,
  user_id uuid NOT NULL,
  period date NOT NULL,
  metric text NOT NULL,
  threshold integer NOT NULL,
  used integer NOT NULL,
  limit_value integer NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.account_usage_alerts ADD CONSTRAINT account_usage_alerts_threshold_check CHECK ((threshold = ANY (ARRAY[70, 90, 100])));
ALTER TABLE public.account_usage_alerts ADD CONSTRAINT account_usage_alerts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.account_usage_alerts ADD CONSTRAINT account_usage_alerts_pkey PRIMARY KEY (id);
ALTER TABLE public.account_usage_alerts ADD CONSTRAINT account_usage_alerts_user_id_period_metric_threshold_key UNIQUE (user_id, period, metric, threshold);

-- ---------- account_usage_monthly ----------
CREATE TABLE public.account_usage_monthly (
  user_id uuid NOT NULL,
  period date NOT NULL,
  metric text NOT NULL,
  used integer NOT NULL DEFAULT 0,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.account_usage_monthly ADD CONSTRAINT account_usage_monthly_used_check CHECK ((used >= 0));
ALTER TABLE public.account_usage_monthly ADD CONSTRAINT account_usage_monthly_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.account_usage_monthly ADD CONSTRAINT account_usage_monthly_pkey PRIMARY KEY (user_id, period, metric);
CREATE INDEX idx_account_usage_period ON public.account_usage_monthly USING btree (period, metric);

-- ---------- agendas ----------
CREATE TABLE public.agendas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  tipo text NOT NULL,
  titulo text NOT NULL,
  cd_municipio text NOT NULL,
  data_hora timestamp with time zone NOT NULL,
  custo_estimado numeric,
  status text NOT NULL DEFAULT 'planejada'::text,
  resultado_percebido integer,
  publico_estimado integer,
  criado_por uuid NOT NULL DEFAULT auth.uid(),
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.agendas ADD CONSTRAINT agendas_tipo_check CHECK ((tipo = ANY (ARRAY['evento'::text, 'visita'::text, 'reuniao'::text, 'carreata'::text, 'outro'::text])));
ALTER TABLE public.agendas ADD CONSTRAINT agendas_status_check CHECK ((status = ANY (ARRAY['planejada'::text, 'realizada'::text, 'cancelada'::text])));
ALTER TABLE public.agendas ADD CONSTRAINT agendas_resultado_percebido_check CHECK (((resultado_percebido >= 1) AND (resultado_percebido <= 5)));
ALTER TABLE public.agendas ADD CONSTRAINT agendas_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.agendas ADD CONSTRAINT agendas_pkey PRIMARY KEY (id);
CREATE INDEX idx_agendas_campanha ON public.agendas USING btree (campanha_id, data_hora DESC);
CREATE INDEX idx_agendas_municipio ON public.agendas USING btree (campanha_id, cd_municipio, data_hora DESC);

-- ---------- audit_logs ----------
CREATE TABLE public.audit_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  campanha_id uuid,
  acao text NOT NULL,
  tabela text,
  registro_id uuid,
  dados_anteriores jsonb,
  dados_novos jsonb,
  ip text,
  user_agent text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE SET NULL;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);
CREATE INDEX idx_audit_logs_campanha ON public.audit_logs USING btree (campanha_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON public.audit_logs USING btree (user_id, created_at DESC);

-- ---------- backtest_execucoes ----------
CREATE TABLE public.backtest_execucoes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  eleicao_alvo smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cargo text NOT NULL DEFAULT 'deputado_federal'::text,
  alvo_tipo text NOT NULL,
  dados_permitidos text NOT NULL,
  split_seed integer,
  n_treino integer,
  n_validacao integer,
  git_hash text,
  parametros_json jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'running'::text,
  iniciado_em timestamp with time zone NOT NULL DEFAULT now(),
  finalizado_em timestamp with time zone,
  observacoes text
);
ALTER TABLE public.backtest_execucoes ADD CONSTRAINT backtest_execucoes_alvo_tipo_check CHECK ((alvo_tipo = ANY (ARRAY['share_bloco'::text, 'candidato_real'::text])));
ALTER TABLE public.backtest_execucoes ADD CONSTRAINT backtest_execucoes_status_check CHECK ((status = ANY (ARRAY['running'::text, 'success'::text, 'failed'::text])));
ALTER TABLE public.backtest_execucoes ADD CONSTRAINT backtest_execucoes_pkey PRIMARY KEY (id);

-- ---------- backtest_metricas ----------
CREATE TABLE public.backtest_metricas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  execucao_id uuid NOT NULL,
  modelo_codigo text NOT NULL,
  conjunto text NOT NULL DEFAULT 'validacao'::text,
  estrato text DEFAULT 'todos'::text,
  spearman numeric,
  kendall numeric,
  precision_at_10 numeric,
  precision_at_20 numeric,
  precision_at_50 numeric,
  recall_at_k numeric,
  ndcg_at_10 numeric,
  ndcg_at_50 numeric,
  mae_norm numeric,
  rmse_norm numeric,
  n_territorios integer,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.backtest_metricas ADD CONSTRAINT backtest_metricas_conjunto_check CHECK ((conjunto = ANY (ARRAY['treino'::text, 'validacao'::text])));
ALTER TABLE public.backtest_metricas ADD CONSTRAINT backtest_metricas_execucao_id_fkey FOREIGN KEY (execucao_id) REFERENCES backtest_execucoes(id) ON DELETE CASCADE;
ALTER TABLE public.backtest_metricas ADD CONSTRAINT backtest_metricas_pkey PRIMARY KEY (id);
CREATE INDEX idx_bt_metricas_exec ON public.backtest_metricas USING btree (execucao_id, modelo_codigo, estrato);

-- ---------- backtest_resultados_territorio ----------
CREATE TABLE public.backtest_resultados_territorio (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  execucao_id uuid NOT NULL,
  modelo_codigo text NOT NULL,
  territorio_tipo text NOT NULL DEFAULT 'municipio'::text,
  territorio_id text NOT NULL,
  nm_territorio text,
  score_previsto numeric,
  posicao_prevista integer,
  share_real numeric,
  posicao_real integer,
  erro_posicao integer,
  hipotese_erro text,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.backtest_resultados_territorio ADD CONSTRAINT backtest_resultados_territorio_execucao_id_fkey FOREIGN KEY (execucao_id) REFERENCES backtest_execucoes(id) ON DELETE CASCADE;
ALTER TABLE public.backtest_resultados_territorio ADD CONSTRAINT backtest_resultados_territorio_pkey PRIMARY KEY (id);
CREATE INDEX idx_bt_result_exec ON public.backtest_resultados_territorio USING btree (execucao_id, modelo_codigo, erro_posicao DESC);

-- ---------- beny_mapa_atuacao_2026 ----------
CREATE TABLE public.beny_mapa_atuacao_2026 (
  cd_municipio integer NOT NULL,
  nm_municipio text,
  eleitorado integer,
  arthur_votos_2022 integer DEFAULT 0,
  aureo_votos_2022 integer DEFAULT 0,
  helio_votos_2022 integer DEFAULT 0,
  potencial numeric,
  tier text,
  verba_pct numeric DEFAULT 0,
  verba_reais numeric DEFAULT 0,
  papel text,
  metodo text DEFAULT 'dobradinha(0.45)+analogo_solidariedade(0.30)+pauta_seguranca(0.15)+eleitorado(0.10)'::text,
  atualizado_em timestamp with time zone DEFAULT now()
);
ALTER TABLE public.beny_mapa_atuacao_2026 ADD CONSTRAINT beny_mapa_atuacao_2026_pkey PRIMARY KEY (cd_municipio);

-- ---------- campaign_members ----------
CREATE TABLE public.campaign_members (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'leitura'::text,
  nome_exibicao text,
  email text,
  ativo boolean NOT NULL DEFAULT true,
  convidado_por uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'coordenador'::text, 'juridico'::text, 'marketing'::text, 'trafego'::text, 'equipe_rua'::text, 'leitura'::text, 'partido'::text, 'operador'::text])));
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_convidado_por_fkey FOREIGN KEY (convidado_por) REFERENCES auth.users(id);
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_pkey PRIMARY KEY (id);
ALTER TABLE public.campaign_members ADD CONSTRAINT campaign_members_campanha_id_user_id_key UNIQUE (campanha_id, user_id);
CREATE INDEX idx_campaign_members_campanha ON public.campaign_members USING btree (campanha_id);
CREATE INDEX idx_campaign_members_user ON public.campaign_members USING btree (user_id);

-- ---------- campanha_territorios ----------
CREATE TABLE public.campanha_territorios (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer NOT NULL,
  sg_uf character(2) NOT NULL,
  prioridade character varying(20) DEFAULT 'media'::character varying,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.campanha_territorios ADD CONSTRAINT campanha_territorios_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.campanha_territorios ADD CONSTRAINT campanha_territorios_pkey PRIMARY KEY (id);
ALTER TABLE public.campanha_territorios ADD CONSTRAINT campanha_territorios_campanha_id_cd_municipio_key UNIQUE (campanha_id, cd_municipio);
CREATE INDEX idx_camp_terr ON public.campanha_territorios USING btree (campanha_id);

-- ---------- campanhas ----------
CREATE TABLE public.campanhas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  nome_candidato character varying(200) NOT NULL,
  cargo character varying(50) NOT NULL,
  sg_uf character(2) NOT NULL,
  sg_partido character varying(20),
  nr_candidato character varying(10),
  orcamento numeric(12,2),
  periodo_inicio date,
  periodo_fim date,
  status character varying(20) DEFAULT 'ativa'::character varying,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  plano text NOT NULL DEFAULT 'trial'::text,
  trial_inicio timestamp with time zone,
  trial_fim timestamp with time zone,
  nm_municipio character varying(200),
  url_foto text,
  links_redes jsonb DEFAULT '{}'::jsonb,
  nome_urna text
);
ALTER TABLE public.campanhas ADD CONSTRAINT campanhas_plano_check CHECK ((plano = ANY (ARRAY['trial'::text, 'basic'::text, 'pro'::text])));
ALTER TABLE public.campanhas ADD CONSTRAINT campanhas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.campanhas ADD CONSTRAINT campanhas_pkey PRIMARY KEY (id);
CREATE INDEX idx_camp_user ON public.campanhas USING btree (user_id);

-- ---------- candidato_concorrentes ----------
CREATE TABLE public.candidato_concorrentes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  nome text NOT NULL,
  nome_urna text,
  tipo text NOT NULL,
  sg_partido text,
  cargo text,
  municipio text,
  ano_referencia integer,
  votos_referencia integer,
  situacao text,
  fonte text,
  observacao text,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.candidato_concorrentes ADD CONSTRAINT candidato_concorrentes_tipo_check CHECK ((tipo = ANY (ARRAY['concorrente_local_2024'::text, 'concorrente_interno_pl_federal_2026_nao_confirmado'::text, 'concorrente_interno_partido_nao_confirmado'::text, 'benchmark_pl_estadual_2022'::text, 'benchmark_partido_referencia'::text, 'benchmark_ideologico'::text, 'benchmark_perfil_similar'::text])));
ALTER TABLE public.candidato_concorrentes ADD CONSTRAINT candidato_concorrentes_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.candidato_concorrentes ADD CONSTRAINT candidato_concorrentes_pkey PRIMARY KEY (id);
CREATE INDEX idx_candidato_concorrentes_campanha ON public.candidato_concorrentes USING btree (campanha_id);

-- ---------- candidato_identidades_eleitorais ----------
CREATE TABLE public.candidato_identidades_eleitorais (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  sq_candidato bigint NOT NULL,
  ano_eleicao smallint NOT NULL,
  nr_turno smallint NOT NULL DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  cd_cargo integer NOT NULL,
  nm_candidato text NOT NULL,
  sg_partido text,
  fonte text NOT NULL DEFAULT 'TSE'::text,
  validado_em timestamp with time zone NOT NULL DEFAULT now(),
  cd_tipo_eleicao integer NOT NULL,
  cd_eleicao integer NOT NULL
);
ALTER TABLE public.candidato_identidades_eleitorais ADD CONSTRAINT candidato_identidades_eleitorais_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.candidato_identidades_eleitorais ADD CONSTRAINT candidato_identidades_eleitorais_pkey PRIMARY KEY (id);
ALTER TABLE public.candidato_identidades_eleitorais ADD CONSTRAINT uq_candidato_identidade_tse_pleito UNIQUE (sq_candidato, ano_eleicao, nr_turno, sg_uf, cd_municipio, cd_cargo, cd_tipo_eleicao, cd_eleicao);
ALTER TABLE public.candidato_identidades_eleitorais ADD CONSTRAINT uq_candidato_identidade_campanha_pleito UNIQUE (campanha_id, ano_eleicao, nr_turno, sg_uf, cd_municipio, cd_cargo, cd_tipo_eleicao, cd_eleicao);
CREATE INDEX idx_candidato_identidade_consulta ON public.candidato_identidades_eleitorais USING btree (sq_candidato, ano_eleicao, nr_turno, sg_uf, cd_municipio, cd_cargo, cd_tipo_eleicao, cd_eleicao);

-- ---------- candidato_perfil ----------
CREATE TABLE public.candidato_perfil (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  arquetipo text,
  temas_principais jsonb,
  temas_secundarios jsonb,
  tom_comunicacao text,
  forca_narrativa numeric(3,2),
  riscos_imagem jsonb,
  oportunidades_tematicas jsonb,
  publico_ideal jsonb,
  resumo_executivo text,
  espectro_ideologico text,
  gerado_em timestamp with time zone DEFAULT now(),
  modelo_ia text
);
ALTER TABLE public.candidato_perfil ADD CONSTRAINT candidato_perfil_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.candidato_perfil ADD CONSTRAINT candidato_perfil_pkey PRIMARY KEY (id);
ALTER TABLE public.candidato_perfil ADD CONSTRAINT candidato_perfil_campanha_id_key UNIQUE (campanha_id);

-- ---------- cobertura_uf ----------
CREATE TABLE public.cobertura_uf (
  sg_uf text NOT NULL,
  dimensao text NOT NULL,
  cobertura_pct numeric,
  detalhe text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.cobertura_uf ADD CONSTRAINT cobertura_uf_pkey PRIMARY KEY (sg_uf, dimensao);

-- ---------- collector_config ----------
CREATE TABLE public.collector_config (
  key text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.collector_config ADD CONSTRAINT collector_config_pkey PRIMARY KEY (key);

-- ---------- collector_daily_budget ----------
CREATE TABLE public.collector_daily_budget (
  day date NOT NULL,
  credits_used integer NOT NULL DEFAULT 0,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.collector_daily_budget ADD CONSTRAINT collector_daily_budget_pkey PRIMARY KEY (day);

-- ---------- collector_domain_health ----------
CREATE TABLE public.collector_domain_health (
  domain text NOT NULL,
  consecutive_failures integer NOT NULL DEFAULT 0,
  circuit_open_until timestamp with time zone,
  last_status text,
  last_success_at timestamp with time zone,
  last_failure_at timestamp with time zone,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.collector_domain_health ADD CONSTRAINT collector_domain_health_pkey PRIMARY KEY (domain);

-- ---------- collector_fetch_cache ----------
CREATE TABLE public.collector_fetch_cache (
  url_hash text NOT NULL,
  url text NOT NULL,
  domain text NOT NULL,
  title text,
  content text,
  status_code integer,
  provider text NOT NULL DEFAULT 'firecrawl'::text,
  fetched_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + '24:00:00'::interval)
);
ALTER TABLE public.collector_fetch_cache ADD CONSTRAINT collector_fetch_cache_pkey PRIMARY KEY (url_hash);
CREATE INDEX collector_fetch_cache_domain_idx ON public.collector_fetch_cache USING btree (domain);
CREATE INDEX collector_fetch_cache_expires_at_idx ON public.collector_fetch_cache USING btree (expires_at);
CREATE INDEX collector_fetch_cache_fetched_at_idx ON public.collector_fetch_cache USING btree (fetched_at);

-- ---------- collector_run_log ----------
CREATE TABLE public.collector_run_log (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  domain text,
  status text NOT NULL DEFAULT 'reserved'::text,
  reason text,
  detail text,
  fetched_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.collector_run_log ADD CONSTRAINT collector_run_log_status_check CHECK ((status = ANY (ARRAY['reserved'::text, 'success'::text, 'failure'::text, 'denied'::text])));
ALTER TABLE public.collector_run_log ADD CONSTRAINT collector_run_log_pkey PRIMARY KEY (id);
CREATE INDEX collector_run_log_domain_idx ON public.collector_run_log USING btree (domain);
CREATE INDEX collector_run_log_fetched_at_idx ON public.collector_run_log USING btree (fetched_at);
CREATE INDEX collector_run_log_run_id_idx ON public.collector_run_log USING btree (run_id);
CREATE INDEX collector_run_log_status_idx ON public.collector_run_log USING btree (status);

-- ---------- crisis_alerts ----------
CREATE TABLE public.crisis_alerts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  mention_id uuid,
  alert_type character varying(50) NOT NULL DEFAULT 'reputacao'::character varying,
  severity character varying(20) NOT NULL DEFAULT 'medio'::character varying,
  title character varying(300) NOT NULL,
  description text,
  recommended_response text,
  recommended_tone character varying(50) NOT NULL DEFAULT 'preventivo'::character varying,
  status character varying(30) NOT NULL DEFAULT 'aberto'::character varying,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.crisis_alerts ADD CONSTRAINT crisis_alerts_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.crisis_alerts ADD CONSTRAINT crisis_alerts_mention_id_fkey FOREIGN KEY (mention_id) REFERENCES reputation_mentions(id) ON DELETE SET NULL;
ALTER TABLE public.crisis_alerts ADD CONSTRAINT crisis_alerts_pkey PRIMARY KEY (id);
CREATE INDEX idx_crisis_alerts_campaign ON public.crisis_alerts USING btree (campaign_id, created_at DESC);

-- ---------- datasus_indicadores ----------
CREATE TABLE public.datasus_indicadores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cd_municipio_ibge integer NOT NULL,
  ano smallint NOT NULL,
  leitos_sus_por_1000hab numeric(6,3),
  cobertura_esf numeric(5,2),
  taxa_mortalidade_infantil numeric(6,2),
  internacoes_por_1000hab numeric(6,2),
  medicos_por_1000hab numeric(6,3)
);
ALTER TABLE public.datasus_indicadores ADD CONSTRAINT datasus_indicadores_cd_municipio_ibge_fkey FOREIGN KEY (cd_municipio_ibge) REFERENCES ibge_municipios(cd_municipio_ibge);
ALTER TABLE public.datasus_indicadores ADD CONSTRAINT datasus_indicadores_pkey PRIMARY KEY (id);
ALTER TABLE public.datasus_indicadores ADD CONSTRAINT datasus_indicadores_cd_municipio_ibge_ano_key UNIQUE (cd_municipio_ibge, ano);

-- ---------- decisoes ----------
CREATE TABLE public.decisoes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  tipo text NOT NULL,
  referencia_tabela text,
  referencia_id uuid,
  decisao text NOT NULL,
  justificativa text NOT NULL,
  dossie_hash text,
  decisor uuid NOT NULL DEFAULT auth.uid(),
  decidido_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.decisoes ADD CONSTRAINT decisoes_decisao_check CHECK ((decisao = ANY (ARRAY['aceita'::text, 'rejeitada'::text, 'ajustada'::text])));
ALTER TABLE public.decisoes ADD CONSTRAINT decisoes_tipo_check CHECK ((tipo = ANY (ARRAY['recomendacao_ia'::text, 'meta'::text, 'tarefa'::text, 'agenda'::text, 'lideranca'::text, 'outro'::text])));
ALTER TABLE public.decisoes ADD CONSTRAINT decisoes_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.decisoes ADD CONSTRAINT decisoes_pkey PRIMARY KEY (id);
CREATE INDEX idx_decisoes_campanha ON public.decisoes USING btree (campanha_id, decidido_em DESC);

-- ---------- dim_cargo_eleitoral ----------
CREATE TABLE public.dim_cargo_eleitoral (
  cd_cargo integer NOT NULL,
  ds_cargo text NOT NULL,
  nivel_eleicao text NOT NULL,
  tipo_eleicao text,
  esfera text,
  ativo boolean DEFAULT true
);
ALTER TABLE public.dim_cargo_eleitoral ADD CONSTRAINT dim_cargo_eleitoral_pkey PRIMARY KEY (cd_cargo);

-- ---------- dim_vagas_eletivas ----------
CREATE TABLE public.dim_vagas_eletivas (
  cd_cargo integer NOT NULL,
  sg_uf character(2) NOT NULL,
  vagas integer NOT NULL,
  fonte text NOT NULL DEFAULT 'TSE Res. 23.670/2021 (apuracao 2022, valida p/ 2024/2026)'::text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.dim_vagas_eletivas ADD CONSTRAINT dim_vagas_eletivas_vagas_check CHECK ((vagas > 0));
ALTER TABLE public.dim_vagas_eletivas ADD CONSTRAINT dim_vagas_eletivas_cd_cargo_fkey FOREIGN KEY (cd_cargo) REFERENCES dim_cargo_eleitoral(cd_cargo);
ALTER TABLE public.dim_vagas_eletivas ADD CONSTRAINT dim_vagas_eletivas_pkey PRIMARY KEY (cd_cargo, sg_uf);

-- ---------- diretor_ia_queries ----------
CREATE TABLE public.diretor_ia_queries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  user_id uuid,
  user_message text NOT NULL,
  primary_intent text NOT NULL,
  secondary_intents jsonb NOT NULL DEFAULT '[]'::jsonb,
  geography jsonb NOT NULL DEFAULT '{}'::jsonb,
  answer_mode text NOT NULL,
  query_hash text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.diretor_ia_queries ADD CONSTRAINT diretor_ia_queries_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.diretor_ia_queries ADD CONSTRAINT diretor_ia_queries_pkey PRIMARY KEY (id);
ALTER TABLE public.diretor_ia_queries ADD CONSTRAINT diretor_ia_queries_query_hash_key UNIQUE (query_hash);
CREATE INDEX diretor_ia_queries_campanha_idx ON public.diretor_ia_queries USING btree (campanha_id, created_at DESC);
CREATE INDEX diretor_ia_queries_hash_idx ON public.diretor_ia_queries USING btree (query_hash);

-- ---------- diretor_ia_query_sources ----------
CREATE TABLE public.diretor_ia_query_sources (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  query_id uuid NOT NULL,
  source_type text NOT NULL,
  source_name text NOT NULL,
  coverage_status text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.diretor_ia_query_sources ADD CONSTRAINT diretor_ia_query_sources_query_id_fkey FOREIGN KEY (query_id) REFERENCES diretor_ia_queries(id) ON DELETE CASCADE;
ALTER TABLE public.diretor_ia_query_sources ADD CONSTRAINT diretor_ia_query_sources_pkey PRIMARY KEY (id);
CREATE INDEX diretor_ia_sources_query_idx ON public.diretor_ia_query_sources USING btree (query_id);

-- ---------- diretor_ia_responses ----------
CREATE TABLE public.diretor_ia_responses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  query_id uuid NOT NULL,
  executor_key text NOT NULL,
  response_markdown text NOT NULL,
  structured_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.diretor_ia_responses ADD CONSTRAINT diretor_ia_responses_query_id_fkey FOREIGN KEY (query_id) REFERENCES diretor_ia_queries(id) ON DELETE CASCADE;
ALTER TABLE public.diretor_ia_responses ADD CONSTRAINT diretor_ia_responses_pkey PRIMARY KEY (id);
CREATE INDEX diretor_ia_responses_query_idx ON public.diretor_ia_responses USING btree (query_id);

-- ---------- dossie_snapshots ----------
CREATE TABLE public.dossie_snapshots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  dossie jsonb NOT NULL,
  hash text NOT NULL,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  dossie_hash text,
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + '06:00:00'::interval)
);
ALTER TABLE public.dossie_snapshots ADD CONSTRAINT dossie_snapshots_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.dossie_snapshots ADD CONSTRAINT dossie_snapshots_pkey PRIMARY KEY (id);
CREATE INDEX dossie_snapshots_campanha_criado_idx ON public.dossie_snapshots USING btree (campanha_id, criado_em DESC);
CREATE UNIQUE INDEX dossie_snapshots_hash_idx ON public.dossie_snapshots USING btree (hash);
CREATE INDEX idx_dossie_snapshots_campaign_created ON public.dossie_snapshots USING btree (campanha_id, criado_em DESC);
CREATE UNIQUE INDEX idx_dossie_snapshots_campaign_hash ON public.dossie_snapshots USING btree (campanha_id, hash);
CREATE INDEX idx_dossie_snapshots_campanha_criado ON public.dossie_snapshots USING btree (campanha_id, criado_em DESC);
CREATE UNIQUE INDEX idx_dossie_snapshots_hash ON public.dossie_snapshots USING btree (dossie_hash);

-- ---------- etl_rejected_rows ----------
CREATE TABLE public.etl_rejected_rows (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  etl_run_id uuid,
  origem text,
  motivo text NOT NULL,
  payload jsonb,
  criado_em timestamp with time zone DEFAULT now()
);
ALTER TABLE public.etl_rejected_rows ADD CONSTRAINT etl_rejected_rows_pkey PRIMARY KEY (id);

-- ---------- etl_runs ----------
CREATE TABLE public.etl_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fonte text,
  ano_eleicao smallint,
  sg_uf character(2),
  cargo_alvo text,
  linhas_lidas bigint DEFAULT 0,
  linhas_inseridas bigint DEFAULT 0,
  linhas_rejeitadas bigint DEFAULT 0,
  arquivo_origem text,
  checksum text,
  status text DEFAULT 'running'::text,
  iniciado_em timestamp with time zone DEFAULT now(),
  finalizado_em timestamp with time zone
);
ALTER TABLE public.etl_runs ADD CONSTRAINT etl_runs_pkey PRIMARY KEY (id);

-- ---------- facebook_observer_sessions ----------
CREATE TABLE public.facebook_observer_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  perfil_nome text NOT NULL,
  perfil_url text,
  cookies_encrypted text,
  grupos_monitorados text[],
  ultima_varredura_at timestamp with time zone,
  status text NOT NULL DEFAULT 'pendente'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  observer_type text NOT NULL DEFAULT 'system'::text,
  campanha_id uuid,
  perfil_id_fb text,
  grupos_ids text[] DEFAULT '{}'::text[],
  total_posts_coletados integer DEFAULT 0,
  ultima_varredura timestamp with time zone,
  ciclos_completos integer DEFAULT 0,
  erro_ultimo text
);
ALTER TABLE public.facebook_observer_sessions ADD CONSTRAINT facebook_observer_sessions_observer_type_check CHECK ((observer_type = ANY (ARRAY['system'::text, 'candidate'::text])));
ALTER TABLE public.facebook_observer_sessions ADD CONSTRAINT facebook_observer_sessions_status_check CHECK ((status = ANY (ARRAY['ativo'::text, 'pausado'::text, 'expirado'::text, 'pendente'::text])));
ALTER TABLE public.facebook_observer_sessions ADD CONSTRAINT facebook_observer_sessions_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.facebook_observer_sessions ADD CONSTRAINT facebook_observer_sessions_pkey PRIMARY KEY (id);
CREATE INDEX fb_obs_campanha_idx ON public.facebook_observer_sessions USING btree (campanha_id);
CREATE INDEX fb_obs_type_idx ON public.facebook_observer_sessions USING btree (observer_type);

-- ---------- feature_flags ----------
CREATE TABLE public.feature_flags (
  rota text NOT NULL,
  ativa boolean NOT NULL DEFAULT true,
  plano_minimo text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.feature_flags ADD CONSTRAINT feature_flags_pkey PRIMARY KEY (rota);

-- ---------- fontes_monitoramento ----------
CREATE TABLE public.fontes_monitoramento (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sg_uf text NOT NULL,
  tipo text NOT NULL,
  nome text NOT NULL,
  url text,
  facebook_group_id text,
  facebook_page_id text,
  rss_url text,
  tags text[] DEFAULT '{}'::text[],
  relevancia integer NOT NULL DEFAULT 5,
  ativo boolean NOT NULL DEFAULT true,
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  firecrawl_enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE public.fontes_monitoramento ADD CONSTRAINT fontes_monitoramento_relevancia_check CHECK (((relevancia >= 1) AND (relevancia <= 10)));
ALTER TABLE public.fontes_monitoramento ADD CONSTRAINT fontes_monitoramento_tipo_check CHECK ((tipo = ANY (ARRAY['portal'::text, 'jornal'::text, 'oficial'::text, 'facebook_group'::text, 'facebook_profile'::text, 'youtube'::text, 'instagram'::text, 'twitter'::text, 'radio'::text, 'tv'::text])));
ALTER TABLE public.fontes_monitoramento ADD CONSTRAINT fontes_monitoramento_pkey PRIMARY KEY (id);
CREATE INDEX fontes_sg_uf_idx ON public.fontes_monitoramento USING btree (sg_uf);
CREATE INDEX fontes_tipo_idx ON public.fontes_monitoramento USING btree (tipo);

-- ---------- funil_apoiadores ----------
CREATE TABLE public.funil_apoiadores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer,
  status text NOT NULL,
  quantidade integer NOT NULL DEFAULT 0,
  fonte text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.funil_apoiadores ADD CONSTRAINT funil_apoiadores_status_check CHECK ((status = ANY (ARRAY['confirmado'::text, 'provavel'::text, 'interessado'::text, 'alcance'::text])));
ALTER TABLE public.funil_apoiadores ADD CONSTRAINT funil_apoiadores_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.funil_apoiadores ADD CONSTRAINT funil_apoiadores_pkey PRIMARY KEY (id);

-- ---------- funil_campanha_semanal ----------
CREATE TABLE public.funil_campanha_semanal (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  semana_inicio date NOT NULL,
  cd_municipio integer,
  nr_zona smallint,
  apoiadores_confirmados integer NOT NULL DEFAULT 0,
  apoiadores_provaveis integer NOT NULL DEFAULT 0,
  interessados integer NOT NULL DEFAULT 0,
  alcancados integer NOT NULL DEFAULT 0,
  investimento_midia numeric NOT NULL DEFAULT 0,
  observacoes text,
  criado_por uuid NOT NULL DEFAULT auth.uid(),
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_investimento_midia_check CHECK ((investimento_midia >= (0)::numeric));
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_interessados_check CHECK ((interessados >= 0));
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_apoiadores_provaveis_check CHECK ((apoiadores_provaveis >= 0));
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_apoiadores_confirmados_check CHECK ((apoiadores_confirmados >= 0));
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_alcancados_check CHECK ((alcancados >= 0));
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.funil_campanha_semanal ADD CONSTRAINT funil_campanha_semanal_pkey PRIMARY KEY (id);
CREATE UNIQUE INDEX funil_campanha_semanal_escopo ON public.funil_campanha_semanal USING btree (campanha_id, semana_inicio, COALESCE(cd_municipio, '-1'::integer), COALESCE((nr_zona)::integer, '-1'::integer));

-- ---------- ia_cache ----------
CREATE TABLE public.ia_cache (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cache_key text NOT NULL,
  prompt text NOT NULL,
  result jsonb NOT NULL,
  campaign_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + '24:00:00'::interval)
);
ALTER TABLE public.ia_cache ADD CONSTRAINT ia_cache_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ia_cache ADD CONSTRAINT ia_cache_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.ia_cache ADD CONSTRAINT ia_cache_pkey PRIMARY KEY (id);
ALTER TABLE public.ia_cache ADD CONSTRAINT ia_cache_cache_key_key UNIQUE (cache_key);
CREATE INDEX idx_ia_cache_campaign_id ON public.ia_cache USING btree (campaign_id);
CREATE INDEX idx_ia_cache_expires_at ON public.ia_cache USING btree (expires_at);

-- ---------- ibge_indicadores ----------
CREATE TABLE public.ibge_indicadores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cd_municipio_ibge integer NOT NULL,
  ano smallint NOT NULL,
  idh numeric(5,3),
  pib_per_capita numeric(12,2),
  renda_media numeric(10,2),
  taxa_urbanizacao numeric(5,2),
  densidade_demografica numeric(10,2),
  taxa_alfabetizacao numeric(5,2),
  populacao_estimada integer
);
ALTER TABLE public.ibge_indicadores ADD CONSTRAINT ibge_indicadores_cd_municipio_ibge_fkey FOREIGN KEY (cd_municipio_ibge) REFERENCES ibge_municipios(cd_municipio_ibge);
ALTER TABLE public.ibge_indicadores ADD CONSTRAINT ibge_indicadores_pkey PRIMARY KEY (id);
ALTER TABLE public.ibge_indicadores ADD CONSTRAINT ibge_indicadores_cd_municipio_ibge_ano_key UNIQUE (cd_municipio_ibge, ano);

-- ---------- ibge_municipios ----------
CREATE TABLE public.ibge_municipios (
  cd_municipio_ibge integer NOT NULL,
  nm_municipio character varying(200) NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_mesorregiao integer,
  nm_mesorregiao character varying(100),
  cd_microrregiao integer,
  nm_microrregiao character varying(100),
  populacao integer,
  area_km2 numeric(10,2),
  latitude numeric(10,7),
  longitude numeric(10,7),
  geo geography(Point,4326)
);
ALTER TABLE public.ibge_municipios ADD CONSTRAINT ibge_municipios_pkey PRIMARY KEY (cd_municipio_ibge);

-- ---------- incidente_decisoes ----------
CREATE TABLE public.incidente_decisoes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  incidente_id uuid NOT NULL,
  decisao text NOT NULL,
  justificativa text,
  autor_id uuid,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.incidente_decisoes ADD CONSTRAINT incidente_decisoes_decisao_check CHECK ((decisao = ANY (ARRAY['criado'::text, 'verificado'::text, 'rejeitado'::text, 'plano_criado'::text, 'aprovado'::text, 'arquivado'::text])));
ALTER TABLE public.incidente_decisoes ADD CONSTRAINT incidente_decisoes_incidente_id_fkey FOREIGN KEY (incidente_id) REFERENCES incidentes(id) ON DELETE CASCADE;
ALTER TABLE public.incidente_decisoes ADD CONSTRAINT incidente_decisoes_autor_id_fkey FOREIGN KEY (autor_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.incidente_decisoes ADD CONSTRAINT incidente_decisoes_pkey PRIMARY KEY (id);

-- ---------- incidente_evidencias ----------
CREATE TABLE public.incidente_evidencias (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  incidente_id uuid NOT NULL,
  inteligencia_territorial_id uuid,
  titulo text NOT NULL,
  url_fonte text,
  fonte text,
  publicado_em timestamp with time zone,
  confianca numeric(3,2),
  verificada boolean NOT NULL DEFAULT false,
  observacao_verificacao text,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.incidente_evidencias ADD CONSTRAINT incidente_evidencias_confianca_check CHECK (((confianca >= (0)::numeric) AND (confianca <= (1)::numeric)));
ALTER TABLE public.incidente_evidencias ADD CONSTRAINT incidente_evidencias_incidente_id_fkey FOREIGN KEY (incidente_id) REFERENCES incidentes(id) ON DELETE CASCADE;
ALTER TABLE public.incidente_evidencias ADD CONSTRAINT incidente_evidencias_inteligencia_territorial_id_fkey FOREIGN KEY (inteligencia_territorial_id) REFERENCES inteligencia_territorial(id) ON DELETE SET NULL;
ALTER TABLE public.incidente_evidencias ADD CONSTRAINT incidente_evidencias_pkey PRIMARY KEY (id);
ALTER TABLE public.incidente_evidencias ADD CONSTRAINT incidente_evidencias_incidente_id_inteligencia_territorial__key UNIQUE (incidente_id, inteligencia_territorial_id);

-- ---------- incidentes ----------
CREATE TABLE public.incidentes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  titulo text NOT NULL,
  resumo text,
  tema tema_territorial,
  bairro text,
  municipio text,
  sg_uf character(2),
  classificacao text NOT NULL DEFAULT 'observacao'::text,
  prioridade smallint NOT NULL DEFAULT 5,
  nivel_verificacao smallint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'triagem'::text,
  risco_juridico smallint NOT NULL DEFAULT 0,
  criado_por uuid,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_risco_juridico_check CHECK (((risco_juridico >= 0) AND (risco_juridico <= 10)));
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_status_check CHECK ((status = ANY (ARRAY['triagem'::text, 'verificando'::text, 'aguarda_aprovacao'::text, 'aprovado'::text, 'arquivado'::text, 'rejeitado'::text])));
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_prioridade_check CHECK (((prioridade >= 1) AND (prioridade <= 10)));
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_classificacao_check CHECK ((classificacao = ANY (ARRAY['risco'::text, 'oportunidade'::text, 'observacao'::text])));
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_nivel_verificacao_check CHECK (((nivel_verificacao >= 0) AND (nivel_verificacao <= 4)));
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.incidentes ADD CONSTRAINT incidentes_pkey PRIMARY KEY (id);
CREATE INDEX idx_incidentes_campanha_status_prioridade ON public.incidentes USING btree (campanha_id, status, prioridade DESC, criado_em DESC);

-- ---------- inteligencia_territorial ----------
CREATE TABLE public.inteligencia_territorial (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  titulo text NOT NULL,
  resumo text,
  fonte text NOT NULL,
  url_fonte text,
  data_publicacao timestamp with time zone,
  tema tema_territorial NOT NULL,
  sentimento sentimento_tipo NOT NULL DEFAULT 'neutro'::sentimento_tipo,
  urgencia smallint NOT NULL DEFAULT 5,
  palavras_chave text[],
  bairro text,
  municipio text NOT NULL,
  sg_uf character(2) NOT NULL,
  latitude double precision,
  longitude double precision,
  raio_metros integer DEFAULT 500,
  local_votacao_id uuid,
  processado_por text DEFAULT 'gemini'::text,
  confianca real DEFAULT 0.8,
  ativo boolean DEFAULT true,
  criado_em timestamp with time zone DEFAULT now(),
  atualizado_em timestamp with time zone DEFAULT now(),
  content_hash text,
  fallback_reason text,
  cd_municipio integer
);
ALTER TABLE public.inteligencia_territorial ADD CONSTRAINT inteligencia_territorial_confianca_check CHECK (((confianca >= (0)::double precision) AND (confianca <= (1)::double precision)));
ALTER TABLE public.inteligencia_territorial ADD CONSTRAINT inteligencia_territorial_urgencia_check CHECK (((urgencia >= 1) AND (urgencia <= 10)));
ALTER TABLE public.inteligencia_territorial ADD CONSTRAINT inteligencia_territorial_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.inteligencia_territorial ADD CONSTRAINT inteligencia_territorial_local_votacao_id_fkey FOREIGN KEY (local_votacao_id) REFERENCES tse_locais_votacao(id);
ALTER TABLE public.inteligencia_territorial ADD CONSTRAINT inteligencia_territorial_pkey PRIMARY KEY (id);
CREATE INDEX idx_intel_campanha ON public.inteligencia_territorial USING btree (campanha_id);
CREATE INDEX idx_intel_geo ON public.inteligencia_territorial USING btree (latitude, longitude) WHERE (latitude IS NOT NULL);
CREATE INDEX idx_intel_municipio ON public.inteligencia_territorial USING btree (municipio, sg_uf);
CREATE INDEX idx_intel_tema ON public.inteligencia_territorial USING btree (tema);
CREATE INDEX idx_intel_urgencia ON public.inteligencia_territorial USING btree (urgencia DESC) WHERE (ativo = true);
CREATE UNIQUE INDEX idx_intel_url_unica ON public.inteligencia_territorial USING btree (campanha_id, url_fonte) WHERE (url_fonte IS NOT NULL);
CREATE INDEX inteligencia_territorial_cd_municipio_idx ON public.inteligencia_territorial USING btree (cd_municipio);
CREATE INDEX inteligencia_territorial_content_hash_idx ON public.inteligencia_territorial USING btree (content_hash);
CREATE UNIQUE INDEX uq_inteligencia_territorial_campanha_url ON public.inteligencia_territorial USING btree (campanha_id, url_fonte);

-- ---------- interacoes_campo ----------
CREATE TABLE public.interacoes_campo (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint,
  bairro text,
  tipo_acao text NOT NULL,
  data_hora timestamp with time zone NOT NULL,
  equipe_tamanho smallint,
  contatos integer NOT NULL DEFAULT 0,
  cadastros integer NOT NULL DEFAULT 0,
  reunioes_confirmadas integer NOT NULL DEFAULT 0,
  comparecimento integer,
  custo numeric(12,2),
  retorno_agendado boolean NOT NULL DEFAULT false,
  fonte text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_custo_check CHECK ((custo >= (0)::numeric));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_contatos_check CHECK ((contatos >= 0));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_comparecimento_check CHECK ((comparecimento >= 0));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_cadastros_check CHECK ((cadastros >= 0));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_reunioes_confirmadas_check CHECK ((reunioes_confirmadas >= 0));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_equipe_tamanho_check CHECK ((equipe_tamanho >= 0));
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.interacoes_campo ADD CONSTRAINT interacoes_campo_pkey PRIMARY KEY (id);
CREATE INDEX idx_interacoes_campo_territorio ON public.interacoes_campo USING btree (campanha_id, cd_municipio, nr_zona, data_hora DESC);

-- ---------- is_eleitoral_cache ----------
CREATE TABLE public.is_eleitoral_cache (
  sg_uf character(2) NOT NULL,
  municipio_id integer NOT NULL,
  municipio_nome character varying(200),
  ano_eleicao smallint NOT NULL,
  cd_cargo integer NOT NULL,
  ds_cargo text,
  eleitorado bigint,
  votos_validos numeric,
  volume_historico_bloco numeric,
  share_historico_bloco numeric,
  comparecimento_historico numeric,
  ranking_volume_historico bigint,
  ranking_share_historico bigint,
  fonte text,
  data_atualizacao smallint,
  status_dados text,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.is_eleitoral_cache ADD CONSTRAINT is_eleitoral_cache_pkey PRIMARY KEY (sg_uf, municipio_id, ano_eleicao, cd_cargo);
CREATE INDEX idx_is_eleitoral_cache_lookup ON public.is_eleitoral_cache USING btree (sg_uf, cd_cargo, municipio_id);

-- ---------- liderancas ----------
CREATE TABLE public.liderancas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  nome text NOT NULL,
  cd_municipio text NOT NULL,
  nr_zona integer,
  alcance_estimado integer,
  telefone text,
  status text NOT NULL DEFAULT 'potencial'::text,
  responsavel text,
  consentimento_registrado boolean NOT NULL DEFAULT false,
  criado_por uuid NOT NULL DEFAULT auth.uid(),
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.liderancas ADD CONSTRAINT liderancas_status_check CHECK ((status = ANY (ARRAY['ativa'::text, 'inativa'::text, 'potencial'::text])));
ALTER TABLE public.liderancas ADD CONSTRAINT liderancas_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.liderancas ADD CONSTRAINT liderancas_pkey PRIMARY KEY (id);
CREATE INDEX idx_liderancas_campanha ON public.liderancas USING btree (campanha_id, status);
CREATE INDEX idx_liderancas_municipio ON public.liderancas USING btree (campanha_id, cd_municipio);

-- ---------- metas_campanha ----------
CREATE TABLE public.metas_campanha (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cenario text NOT NULL,
  votos_meta integer NOT NULL,
  viabilidade text,
  teto_historico integer,
  piso_historico integer,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_cenario_check CHECK ((cenario = ANY (ARRAY['conservador'::text, 'provavel'::text, 'otimista'::text])));
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_votos_meta_check CHECK ((votos_meta > 0));
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_viabilidade_check CHECK ((viabilidade = ANY (ARRAY['viavel'::text, 'apertada'::text, 'irreal'::text])));
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_pkey PRIMARY KEY (id);
ALTER TABLE public.metas_campanha ADD CONSTRAINT metas_campanha_campanha_id_cenario_key UNIQUE (campanha_id, cenario);

-- ---------- metas_territoriais ----------
CREATE TABLE public.metas_territoriais (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer NOT NULL,
  sg_uf character(2) NOT NULL,
  nm_referencia text,
  votos_meta_piso integer NOT NULL,
  votos_meta_operacional integer NOT NULL,
  observacoes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.metas_territoriais ADD CONSTRAINT metas_territoriais_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.metas_territoriais ADD CONSTRAINT metas_territoriais_pkey PRIMARY KEY (id);
ALTER TABLE public.metas_territoriais ADD CONSTRAINT metas_territoriais_campanha_id_cd_municipio_key UNIQUE (campanha_id, cd_municipio);

-- ---------- metas_territorio ----------
CREATE TABLE public.metas_territorio (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio text NOT NULL,
  nr_zona integer,
  votos_meta integer NOT NULL DEFAULT 0,
  origem text NOT NULL DEFAULT 'automatica'::text,
  votos_proxy_atual integer,
  criado_por uuid DEFAULT auth.uid(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.metas_territorio ADD CONSTRAINT metas_territorio_origem_check CHECK ((origem = ANY (ARRAY['automatica'::text, 'manual'::text])));
ALTER TABLE public.metas_territorio ADD CONSTRAINT metas_territorio_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.metas_territorio ADD CONSTRAINT metas_territorio_pkey PRIMARY KEY (id);
CREATE UNIQUE INDEX ux_metas_territorio ON public.metas_territorio USING btree (campanha_id, cd_municipio, COALESCE(nr_zona, '-1'::integer));

-- ---------- midia_testes_territoriais ----------
CREATE TABLE public.midia_testes_territoriais (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint,
  bairro text,
  canal text NOT NULL DEFAULT 'meta_ads'::text,
  objetivo text NOT NULL,
  periodo_inicio date NOT NULL,
  periodo_fim date NOT NULL,
  investimento numeric(12,2) NOT NULL,
  alcance integer,
  impressoes integer,
  contatos integer,
  cadastros integer,
  reunioes integer,
  cpl numeric(12,2),
  status text NOT NULL DEFAULT 'teste'::text,
  fonte text NOT NULL,
  dados_brutos jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_status_check CHECK ((status = ANY (ARRAY['teste'::text, 'escala'::text, 'pausado'::text, 'encerrado'::text])));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_cadastros_check CHECK ((cadastros >= 0));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_contatos_check CHECK ((contatos >= 0));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_impressoes_check CHECK ((impressoes >= 0));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_alcance_check CHECK ((alcance >= 0));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_investimento_check CHECK ((investimento >= (0)::numeric));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_reunioes_check CHECK ((reunioes >= 0));
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.midia_testes_territoriais ADD CONSTRAINT midia_testes_territoriais_pkey PRIMARY KEY (id);
CREATE INDEX idx_midia_testes_territorio ON public.midia_testes_territoriais USING btree (campanha_id, cd_municipio, nr_zona, periodo_fim DESC);

-- ---------- modelos_score ----------
CREATE TABLE public.modelos_score (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  codigo text NOT NULL,
  nome text NOT NULL,
  versao text NOT NULL,
  descricao text,
  status text NOT NULL DEFAULT 'draft'::text,
  formula_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  features_json jsonb DEFAULT '{}'::jsonb,
  pesos_json jsonb DEFAULT '{}'::jsonb,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  ativado_em timestamp with time zone,
  desativado_em timestamp with time zone,
  criado_por text DEFAULT 'sistema'::text
);
ALTER TABLE public.modelos_score ADD CONSTRAINT modelos_score_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'testing'::text, 'shadow'::text, 'active'::text, 'deprecated'::text])));
ALTER TABLE public.modelos_score ADD CONSTRAINT modelos_score_pkey PRIMARY KEY (id);
ALTER TABLE public.modelos_score ADD CONSTRAINT uq_modelos_score_codigo UNIQUE (codigo);
ALTER TABLE public.modelos_score ADD CONSTRAINT modelos_score_codigo_key UNIQUE (codigo);

-- ---------- monitored_terms ----------
CREATE TABLE public.monitored_terms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  term character varying(200) NOT NULL,
  term_type character varying(30) NOT NULL DEFAULT 'candidato'::character varying,
  is_active boolean NOT NULL DEFAULT true,
  source_scope character varying(30) NOT NULL DEFAULT 'all'::character varying,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.monitored_terms ADD CONSTRAINT monitored_terms_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.monitored_terms ADD CONSTRAINT monitored_terms_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.monitored_terms ADD CONSTRAINT monitored_terms_pkey PRIMARY KEY (id);
ALTER TABLE public.monitored_terms ADD CONSTRAINT monitored_terms_campaign_id_term_key UNIQUE (campaign_id, term);
CREATE INDEX idx_monitored_terms_campaign ON public.monitored_terms USING btree (campaign_id);

-- ---------- monitoring_jobs ----------
CREATE TABLE public.monitoring_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone,
  status character varying(30) NOT NULL DEFAULT 'executando'::character varying,
  terms_processed integer NOT NULL DEFAULT 0,
  mentions_found integer NOT NULL DEFAULT 0,
  mentions_inserted integer NOT NULL DEFAULT 0,
  duplicates_ignored integer NOT NULL DEFAULT 0,
  alerts_created integer NOT NULL DEFAULT 0,
  error_message text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.monitoring_jobs ADD CONSTRAINT monitoring_jobs_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.monitoring_jobs ADD CONSTRAINT monitoring_jobs_pkey PRIMARY KEY (id);
CREATE INDEX idx_monitoring_jobs_campaign ON public.monitoring_jobs USING btree (campaign_id, started_at DESC);

-- ---------- municipios_correspondencia ----------
CREATE TABLE public.municipios_correspondencia (
  cd_municipio_tse integer NOT NULL,
  cd_municipio_ibge integer NOT NULL,
  nm_municipio character varying(200),
  sg_uf character(2) NOT NULL
);
ALTER TABLE public.municipios_correspondencia ADD CONSTRAINT municipios_correspondencia_cd_municipio_ibge_fkey FOREIGN KEY (cd_municipio_ibge) REFERENCES ibge_municipios(cd_municipio_ibge);
ALTER TABLE public.municipios_correspondencia ADD CONSTRAINT municipios_correspondencia_pkey PRIMARY KEY (cd_municipio_tse, sg_uf);
CREATE INDEX idx_corresp_ibge ON public.municipios_correspondencia USING btree (cd_municipio_ibge);

-- ---------- mv_resumo_municipio ----------
CREATE TABLE public.mv_resumo_municipio (
  sg_uf text,
  cd_municipio integer,
  ano_eleicao smallint,
  total_zonas integer,
  total_secoes integer,
  total_votos bigint,
  total_candidatos integer
);
CREATE UNIQUE INDEX idx_mv_resumo ON public.mv_resumo_municipio USING btree (sg_uf, cd_municipio, ano_eleicao);
CREATE INDEX idx_mv_resumo_municipio_uf ON public.mv_resumo_municipio USING btree (sg_uf);

-- ---------- noticias_monitoramento ----------
CREATE TABLE public.noticias_monitoramento (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  fonte_id uuid,
  sg_uf text NOT NULL DEFAULT 'PR'::text,
  titulo text NOT NULL,
  resumo text,
  url text,
  publicado_at timestamp with time zone,
  coletado_at timestamp with time zone NOT NULL DEFAULT now(),
  tags text[] DEFAULT '{}'::text[],
  municipios_mencionados text[] DEFAULT '{}'::text[],
  candidatos_mencionados text[] DEFAULT '{}'::text[],
  sentimento text,
  relevancia_score integer DEFAULT 5,
  processado_ia boolean NOT NULL DEFAULT false,
  resumo_ia text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  autor text,
  url_imagem text,
  observer_id uuid,
  origem text DEFAULT 'rss'::text
);
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_sentimento_check CHECK ((sentimento = ANY (ARRAY['positivo'::text, 'neutro'::text, 'negativo'::text, 'alerta'::text])));
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_relevancia_score_check CHECK (((relevancia_score >= 1) AND (relevancia_score <= 10)));
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_origem_check CHECK ((origem = ANY (ARRAY['rss'::text, 'facebook_group'::text, 'facebook_page'::text, 'manual'::text, 'scraping'::text])));
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_fonte_id_fkey FOREIGN KEY (fonte_id) REFERENCES fontes_monitoramento(id) ON DELETE SET NULL;
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_observer_id_fkey FOREIGN KEY (observer_id) REFERENCES facebook_observer_sessions(id) ON DELETE SET NULL;
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_pkey PRIMARY KEY (id);
ALTER TABLE public.noticias_monitoramento ADD CONSTRAINT noticias_monitoramento_url_key UNIQUE (url);
CREATE INDEX noticias_candidatos_idx ON public.noticias_monitoramento USING gin (candidatos_mencionados);
CREATE INDEX noticias_municipios_idx ON public.noticias_monitoramento USING gin (municipios_mencionados);
CREATE INDEX noticias_publicado_idx ON public.noticias_monitoramento USING btree (publicado_at DESC);

-- ---------- partidos_espectro ----------
CREATE TABLE public.partidos_espectro (
  id integer NOT NULL DEFAULT nextval('partidos_espectro_id_seq'::regclass),
  nr_partido integer,
  sg_partido text NOT NULL,
  nm_partido text NOT NULL,
  espectro text NOT NULL,
  score integer NOT NULL,
  ativo_2026 boolean NOT NULL DEFAULT true,
  observacoes text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.partidos_espectro ADD CONSTRAINT partidos_espectro_espectro_check CHECK ((espectro = ANY (ARRAY['esquerda'::text, 'centro-esquerda'::text, 'centro'::text, 'centro-direita'::text, 'direita'::text])));
ALTER TABLE public.partidos_espectro ADD CONSTRAINT partidos_espectro_score_check CHECK (((score >= 1) AND (score <= 10)));
ALTER TABLE public.partidos_espectro ADD CONSTRAINT partidos_espectro_pkey PRIMARY KEY (id);
ALTER TABLE public.partidos_espectro ADD CONSTRAINT partidos_espectro_sg_partido_key UNIQUE (sg_partido);
CREATE INDEX partidos_espectro_espectro_idx ON public.partidos_espectro USING btree (espectro);

-- ---------- payment_customers ----------
CREATE TABLE public.payment_customers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text,
  phone text,
  provider text NOT NULL DEFAULT 'asaas'::text,
  provider_customer_id text,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_customers ADD CONSTRAINT payment_customers_pkey PRIMARY KEY (id);
ALTER TABLE public.payment_customers ADD CONSTRAINT payment_customers_provider_provider_customer_id_key UNIQUE (provider, provider_customer_id);
ALTER TABLE public.payment_customers ADD CONSTRAINT payment_customers_provider_email_key UNIQUE (provider, email);

-- ---------- payment_entitlements ----------
CREATE TABLE public.payment_entitlements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  order_id uuid,
  email text NOT NULL,
  product text NOT NULL DEFAULT 'radar_eleitoral'::text,
  plan_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  access_key_id uuid,
  user_id uuid,
  starts_at timestamp with time zone NOT NULL DEFAULT now(),
  ends_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  limits jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.payment_entitlements ADD CONSTRAINT payment_entitlements_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'cancelled'::text, 'expired'::text])));
ALTER TABLE public.payment_entitlements ADD CONSTRAINT payment_entitlements_order_id_fkey FOREIGN KEY (order_id) REFERENCES payment_orders(id) ON DELETE CASCADE;
ALTER TABLE public.payment_entitlements ADD CONSTRAINT payment_entitlements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.payment_entitlements ADD CONSTRAINT payment_entitlements_access_key_id_fkey FOREIGN KEY (access_key_id) REFERENCES access_keys(id) ON DELETE SET NULL;
ALTER TABLE public.payment_entitlements ADD CONSTRAINT payment_entitlements_pkey PRIMARY KEY (id);
CREATE INDEX idx_payment_entitlements_email_status ON public.payment_entitlements USING btree (email, status, created_at DESC);
CREATE UNIQUE INDEX uq_payment_entitlements_order_id ON public.payment_entitlements USING btree (order_id) WHERE (order_id IS NOT NULL);

-- ---------- payment_orders ----------
CREATE TABLE public.payment_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_id uuid,
  email text NOT NULL,
  product text NOT NULL DEFAULT 'radar_eleitoral'::text,
  plan_code text NOT NULL,
  billing_type text NOT NULL DEFAULT 'UNDEFINED'::text,
  provider text NOT NULL DEFAULT 'asaas'::text,
  provider_customer_id text,
  provider_payment_id text,
  provider_subscription_id text,
  checkout_url text,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'BRL'::text,
  status text NOT NULL DEFAULT 'pending'::text,
  paid_at timestamp with time zone,
  expires_at timestamp with time zone,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  billing_period text,
  duration_days integer,
  plan_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'created'::text, 'confirmed'::text, 'received'::text, 'overdue'::text, 'refunded'::text, 'chargeback'::text, 'cancelled'::text, 'failed'::text])));
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_amount_cents_check CHECK ((amount_cents >= 0));
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES payment_customers(id) ON DELETE SET NULL;
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_pkey PRIMARY KEY (id);
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_provider_provider_payment_id_key UNIQUE (provider, provider_payment_id);
CREATE INDEX idx_payment_orders_email_status ON public.payment_orders USING btree (email, status, created_at DESC);
CREATE INDEX idx_payment_orders_provider_payment ON public.payment_orders USING btree (provider, provider_payment_id);

-- ---------- payment_webhook_events ----------
CREATE TABLE public.payment_webhook_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'asaas'::text,
  event_type text NOT NULL,
  provider_event_id text,
  provider_payment_id text,
  provider_subscription_id text,
  payload jsonb NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  processing_error text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  processed_at timestamp with time zone
);
ALTER TABLE public.payment_webhook_events ADD CONSTRAINT payment_webhook_events_pkey PRIMARY KEY (id);
CREATE INDEX idx_payment_webhook_events_payment ON public.payment_webhook_events USING btree (provider, provider_payment_id, created_at DESC);
CREATE UNIQUE INDEX uq_payment_webhook_events_provider_event ON public.payment_webhook_events USING btree (provider, provider_event_id) WHERE (provider_event_id IS NOT NULL);

-- ---------- plan_catalog ----------
CREATE TABLE public.plan_catalog (
  code text NOT NULL,
  product text NOT NULL DEFAULT 'radar_eleitoral'::text,
  name text NOT NULL,
  description text NOT NULL,
  amount_cents integer NOT NULL,
  billing_period text NOT NULL,
  duration_days integer,
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.plan_catalog ADD CONSTRAINT plan_catalog_amount_cents_check CHECK ((amount_cents >= 0));
ALTER TABLE public.plan_catalog ADD CONSTRAINT plan_catalog_billing_period_check CHECK ((billing_period = ANY (ARRAY['one_time'::text, 'quarterly'::text, 'custom'::text])));
ALTER TABLE public.plan_catalog ADD CONSTRAINT plan_catalog_pkey PRIMARY KEY (code);

-- ---------- planos_resposta_incidente ----------
CREATE TABLE public.planos_resposta_incidente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  incidente_id uuid NOT NULL,
  tipo_acao text NOT NULL,
  objetivo text NOT NULL,
  orientacao text,
  cta text,
  requer_juridico boolean NOT NULL DEFAULT true,
  aprovado_por uuid,
  aprovado_em timestamp with time zone,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.planos_resposta_incidente ADD CONSTRAINT planos_resposta_incidente_tipo_acao_check CHECK ((tipo_acao = ANY (ARRAY['monitorar'::text, 'informar'::text, 'explicar'::text, 'vistoriar'::text, 'propor'::text, 'mobilizar'::text, 'visitar'::text, 'responder'::text, 'contrapor'::text, 'denunciar'::text, 'nenhuma'::text])));
ALTER TABLE public.planos_resposta_incidente ADD CONSTRAINT planos_resposta_incidente_incidente_id_fkey FOREIGN KEY (incidente_id) REFERENCES incidentes(id) ON DELETE CASCADE;
ALTER TABLE public.planos_resposta_incidente ADD CONSTRAINT planos_resposta_incidente_aprovado_por_fkey FOREIGN KEY (aprovado_por) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.planos_resposta_incidente ADD CONSTRAINT planos_resposta_incidente_pkey PRIMARY KEY (id);

-- ---------- platform_admins ----------
CREATE TABLE public.platform_admins (
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'superadmin'::text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.platform_admins ADD CONSTRAINT platform_admins_role_check CHECK ((role = ANY (ARRAY['superadmin'::text, 'financeiro'::text, 'suporte'::text, 'auditor'::text])));
ALTER TABLE public.platform_admins ADD CONSTRAINT platform_admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.platform_admins ADD CONSTRAINT platform_admins_pkey PRIMARY KEY (user_id);

-- ---------- poi_osm ----------
CREATE TABLE public.poi_osm (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  categoria text NOT NULL,
  nome text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  osm_id text NOT NULL,
  tags jsonb NOT NULL DEFAULT '{}'::jsonb,
  coletado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.poi_osm ADD CONSTRAINT poi_osm_coordenadas_brasil CHECK (((latitude >= ('-35'::integer)::double precision) AND (latitude <= (6)::double precision) AND ((longitude >= ('-75'::integer)::double precision) AND (longitude <= ('-28'::integer)::double precision))));
ALTER TABLE public.poi_osm ADD CONSTRAINT poi_osm_pkey PRIMARY KEY (id);
ALTER TABLE public.poi_osm ADD CONSTRAINT poi_osm_osm_id_key UNIQUE (osm_id);
CREATE INDEX idx_poi_osm_uf_municipio_categoria ON public.poi_osm USING btree (sg_uf, cd_municipio, categoria);

-- ---------- radar_diagnosticos ----------
CREATE TABLE public.radar_diagnosticos (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  prospect_id uuid,
  nome_cliente text NOT NULL,
  email text,
  telefone text,
  candidato text,
  municipio text NOT NULL,
  uf text NOT NULL,
  cargo text,
  status text NOT NULL DEFAULT 'lead'::text,
  valor numeric(12,2),
  responsavel text,
  prazo_entrega date,
  link_relatorio text,
  observacoes text,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.radar_diagnosticos ADD CONSTRAINT radar_diagnosticos_uf_check CHECK ((char_length(uf) = 2));
ALTER TABLE public.radar_diagnosticos ADD CONSTRAINT radar_diagnosticos_status_check CHECK ((status = ANY (ARRAY['lead'::text, 'vendido'::text, 'em_producao'::text, 'entregue'::text, 'pos_venda'::text, 'cancelado'::text])));
ALTER TABLE public.radar_diagnosticos ADD CONSTRAINT radar_diagnosticos_pkey PRIMARY KEY (id);
CREATE INDEX idx_radar_diagnosticos_criado_em ON public.radar_diagnosticos USING btree (criado_em DESC);
CREATE INDEX idx_radar_diagnosticos_prospect ON public.radar_diagnosticos USING btree (prospect_id);
CREATE INDEX idx_radar_diagnosticos_status ON public.radar_diagnosticos USING btree (status);
CREATE INDEX idx_radar_diagnosticos_uf_municipio ON public.radar_diagnosticos USING btree (uf, municipio);

-- ---------- radar_news_feed ----------
CREATE TABLE public.radar_news_feed (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone DEFAULT now(),
  published_at timestamp with time zone,
  source_name character varying(255),
  source_url text,
  title text NOT NULL,
  content text,
  sentiment_score numeric(3,2),
  embedding extensions.vector(1536),
  campaign_id uuid
);
ALTER TABLE public.radar_news_feed ADD CONSTRAINT radar_news_feed_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES vollare_campaigns(id) ON DELETE SET NULL;
ALTER TABLE public.radar_news_feed ADD CONSTRAINT radar_news_feed_pkey PRIMARY KEY (id);

-- ---------- radar_social_feed ----------
CREATE TABLE public.radar_social_feed (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone DEFAULT now(),
  post_date timestamp with time zone,
  platform character varying(50),
  author_username character varying(255),
  post_url text,
  content text,
  metrics jsonb DEFAULT '{}'::jsonb,
  is_ad boolean DEFAULT false,
  sentiment_score numeric(3,2),
  campaign_id uuid
);
ALTER TABLE public.radar_social_feed ADD CONSTRAINT radar_social_feed_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES vollare_campaigns(id) ON DELETE SET NULL;
ALTER TABLE public.radar_social_feed ADD CONSTRAINT radar_social_feed_pkey PRIMARY KEY (id);

-- ---------- recomendacoes ----------
CREATE TABLE public.recomendacoes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  cd_municipio integer,
  sg_uf character(2),
  tipo character varying(30) NOT NULL,
  titulo character varying(300),
  conteudo jsonb NOT NULL,
  explicacao jsonb DEFAULT '{}'::jsonb,
  score_confianca numeric(3,2),
  status character varying(20) DEFAULT 'pendente'::character varying,
  created_at timestamp with time zone DEFAULT now(),
  origem text,
  autor_tipo text
);
ALTER TABLE public.recomendacoes ADD CONSTRAINT recomendacoes_origem_chk CHECK ((origem = ANY (ARRAY['manual'::text, 'regra'::text, 'modelo'::text, 'ia'::text])));
ALTER TABLE public.recomendacoes ADD CONSTRAINT recomendacoes_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.recomendacoes ADD CONSTRAINT recomendacoes_pkey PRIMARY KEY (id);
CREATE INDEX idx_recom_camp ON public.recomendacoes USING btree (campanha_id, tipo, created_at DESC);

-- ---------- relatorios ----------
CREATE TABLE public.relatorios (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  tipo character varying(30) NOT NULL,
  titulo character varying(300),
  filtros jsonb,
  storage_path character varying(500),
  fontes jsonb,
  metodologia text,
  gerado_por uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.relatorios ADD CONSTRAINT relatorios_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.relatorios ADD CONSTRAINT relatorios_pkey PRIMARY KEY (id);
CREATE INDEX idx_relat_camp ON public.relatorios USING btree (campanha_id, created_at DESC);

-- ---------- relatorios_semanais_campanha ----------
CREATE TABLE public.relatorios_semanais_campanha (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  semana_inicio date NOT NULL,
  dados jsonb NOT NULL,
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.relatorios_semanais_campanha ADD CONSTRAINT relatorios_semanais_campanha_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.relatorios_semanais_campanha ADD CONSTRAINT relatorios_semanais_campanha_pkey PRIMARY KEY (id);
ALTER TABLE public.relatorios_semanais_campanha ADD CONSTRAINT relatorios_semanais_campanha_campanha_id_semana_inicio_key UNIQUE (campanha_id, semana_inicio);

-- ---------- reputation_mentions ----------
CREATE TABLE public.reputation_mentions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  monitored_term_id uuid,
  source_name character varying(200) NOT NULL,
  source_url text NOT NULL,
  normalized_url_hash character varying(64),
  title text NOT NULL,
  summary text,
  published_at timestamp with time zone,
  collected_at timestamp with time zone NOT NULL DEFAULT now(),
  sentiment character varying(20) NOT NULL DEFAULT 'neutro'::character varying,
  reputational_risk smallint NOT NULL DEFAULT 0,
  political_risk smallint NOT NULL DEFAULT 0,
  communication_risk smallint NOT NULL DEFAULT 0,
  legal_attention_level smallint NOT NULL DEFAULT 0,
  urgency_score smallint NOT NULL DEFAULT 0,
  ai_summary text,
  ai_recommendation text,
  recommended_action character varying(50) NOT NULL DEFAULT 'monitorar'::character varying,
  status character varying(30) NOT NULL DEFAULT 'novo'::character varying,
  raw_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_political_risk_check CHECK (((political_risk >= 0) AND (political_risk <= 10)));
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_communication_risk_check CHECK (((communication_risk >= 0) AND (communication_risk <= 10)));
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_urgency_score_check CHECK (((urgency_score >= 0) AND (urgency_score <= 10)));
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_reputational_risk_check CHECK (((reputational_risk >= 0) AND (reputational_risk <= 10)));
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_legal_attention_level_check CHECK (((legal_attention_level >= 0) AND (legal_attention_level <= 10)));
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_monitored_term_id_fkey FOREIGN KEY (monitored_term_id) REFERENCES monitored_terms(id) ON DELETE SET NULL;
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_pkey PRIMARY KEY (id);
ALTER TABLE public.reputation_mentions ADD CONSTRAINT reputation_mentions_campaign_id_source_url_key UNIQUE (campaign_id, source_url);
CREATE INDEX idx_reputation_mentions_campaign ON public.reputation_mentions USING btree (campaign_id, created_at DESC);

-- ---------- rj_decisao_territorial_snapshot ----------
CREATE TABLE public.rj_decisao_territorial_snapshot (
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  nr_zona integer NOT NULL,
  score_afinidade_pl numeric,
  ranking_afinidade bigint,
  faixa_afinidade text,
  score_oportunidade numeric,
  ranking_oportunidade bigint,
  faixa_oportunidade text,
  decisao text NOT NULL,
  prioridade_operacional integer NOT NULL,
  status_midia text NOT NULL,
  status_lideranca text NOT NULL,
  status_logistica text NOT NULL,
  confianca_preditiva text NOT NULL,
  explicacao jsonb NOT NULL,
  atualizado_em date NOT NULL,
  capturado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.rj_decisao_territorial_snapshot ADD CONSTRAINT rj_decisao_territorial_snapshot_pkey PRIMARY KEY (cd_municipio, nr_zona);

-- ---------- score_evidencias ----------
CREATE TABLE public.score_evidencias (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  score_snapshot_id uuid NOT NULL,
  componente text NOT NULL,
  fonte text,
  fonte_id text,
  valor_bruto numeric,
  valor_normalizado numeric,
  peso numeric,
  contribuicao numeric,
  data_fonte timestamp with time zone,
  confianca_fonte numeric,
  explicacao text
);
ALTER TABLE public.score_evidencias ADD CONSTRAINT score_evidencias_score_snapshot_id_fkey FOREIGN KEY (score_snapshot_id) REFERENCES score_snapshots(id) ON DELETE CASCADE;
ALTER TABLE public.score_evidencias ADD CONSTRAINT score_evidencias_pkey PRIMARY KEY (id);
CREATE INDEX idx_score_evid_snap ON public.score_evidencias USING btree (score_snapshot_id, componente);

-- ---------- score_execucoes ----------
CREATE TABLE public.score_execucoes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  modelo_id uuid NOT NULL,
  campanha_id uuid,
  iniciado_em timestamp with time zone NOT NULL DEFAULT now(),
  finalizado_em timestamp with time zone,
  status text NOT NULL DEFAULT 'running'::text,
  territorios_processados integer DEFAULT 0,
  erros integer DEFAULT 0,
  parametros_json jsonb DEFAULT '{}'::jsonb,
  metricas_json jsonb DEFAULT '{}'::jsonb,
  log_json jsonb DEFAULT '{}'::jsonb
);
ALTER TABLE public.score_execucoes ADD CONSTRAINT score_execucoes_status_check CHECK ((status = ANY (ARRAY['running'::text, 'success'::text, 'failed'::text, 'partial'::text])));
ALTER TABLE public.score_execucoes ADD CONSTRAINT score_execucoes_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.score_execucoes ADD CONSTRAINT score_execucoes_modelo_id_fkey FOREIGN KEY (modelo_id) REFERENCES modelos_score(id);
ALTER TABLE public.score_execucoes ADD CONSTRAINT score_execucoes_pkey PRIMARY KEY (id);
CREATE INDEX idx_score_exec_camp ON public.score_execucoes USING btree (campanha_id);
CREATE INDEX idx_score_exec_modelo ON public.score_execucoes USING btree (modelo_id, iniciado_em DESC);

-- ---------- score_snapshots ----------
CREATE TABLE public.score_snapshots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  territorio_tipo text NOT NULL DEFAULT 'municipio'::text,
  territorio_id text NOT NULL,
  modelo_id uuid NOT NULL,
  data_referencia date NOT NULL DEFAULT CURRENT_DATE,
  ioc numeric,
  iat numeric,
  cvp numeric,
  eficiencia_custo numeric,
  concorrencia numeric,
  momentum numeric,
  capacidade_operacional numeric,
  risco numeric,
  confianca numeric,
  score_prioridade numeric,
  componentes_json jsonb DEFAULT '{}'::jsonb,
  evidencias_json jsonb DEFAULT '{}'::jsonb,
  criado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.score_snapshots ADD CONSTRAINT score_snapshots_territorio_tipo_check CHECK ((territorio_tipo = ANY (ARRAY['municipio'::text, 'zona'::text, 'secao'::text, 'local'::text, 'bairro'::text, 'rm'::text])));
ALTER TABLE public.score_snapshots ADD CONSTRAINT score_snapshots_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.score_snapshots ADD CONSTRAINT score_snapshots_modelo_id_fkey FOREIGN KEY (modelo_id) REFERENCES modelos_score(id);
ALTER TABLE public.score_snapshots ADD CONSTRAINT score_snapshots_pkey PRIMARY KEY (id);
CREATE INDEX idx_score_snapshot_camp ON public.score_snapshots USING btree (campanha_id, modelo_id, data_referencia DESC);
CREATE UNIQUE INDEX uq_score_snapshot ON public.score_snapshots USING btree (campanha_id, territorio_tipo, territorio_id, modelo_id, data_referencia);

-- ---------- scores_territoriais ----------
CREATE TABLE public.scores_territoriais (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid,
  cd_municipio integer NOT NULL,
  sg_uf character(2) NOT NULL,
  nr_zona smallint,
  ioc numeric(5,2) NOT NULL DEFAULT 0,
  iat numeric(5,2) NOT NULL DEFAULT 0,
  cvp numeric(10,2) NOT NULL DEFAULT 0,
  risco numeric(5,2) NOT NULL DEFAULT 0,
  concorrencia numeric(5,2) NOT NULL DEFAULT 0,
  score_prioridade numeric(5,2) NOT NULL DEFAULT 0,
  classificacao character varying(20),
  explicacao jsonb DEFAULT '{}'::jsonb,
  componentes jsonb DEFAULT '{}'::jsonb,
  modelo_versao character varying(20) NOT NULL,
  calculado_em timestamp with time zone DEFAULT now()
);
ALTER TABLE public.scores_territoriais ADD CONSTRAINT fk_scores_modelo_versao FOREIGN KEY (modelo_versao) REFERENCES modelos_score(codigo);
ALTER TABLE public.scores_territoriais ADD CONSTRAINT scores_territoriais_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.scores_territoriais ADD CONSTRAINT scores_territoriais_pkey PRIMARY KEY (id);
ALTER TABLE public.scores_territoriais ADD CONSTRAINT scores_territoriais_campanha_id_cd_municipio_nr_zona_key UNIQUE (campanha_id, cd_municipio, nr_zona);
CREATE INDEX idx_scores_camp ON public.scores_territoriais USING btree (campanha_id, score_prioridade DESC);
CREATE INDEX idx_scores_municipio ON public.scores_territoriais USING btree (cd_municipio);
CREATE INDEX idx_scores_uf ON public.scores_territoriais USING btree (sg_uf, score_prioridade DESC);
CREATE UNIQUE INDEX idx_scores_unique_com_zona ON public.scores_territoriais USING btree (campanha_id, cd_municipio, nr_zona) WHERE (nr_zona IS NOT NULL);
CREATE UNIQUE INDEX idx_scores_unique_sem_zona ON public.scores_territoriais USING btree (campanha_id, cd_municipio) WHERE (nr_zona IS NULL);

-- ---------- situacao_diaria ----------
CREATE TABLE public.situacao_diaria (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  data date NOT NULL,
  status_geral text NOT NULL,
  mudancas jsonb NOT NULL DEFAULT '[]'::jsonb,
  riscos jsonb NOT NULL DEFAULT '[]'::jsonb,
  oportunidades jsonb NOT NULL DEFAULT '[]'::jsonb,
  acoes_recomendadas jsonb NOT NULL DEFAULT '[]'::jsonb,
  dossie_hash text,
  gerado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.situacao_diaria ADD CONSTRAINT situacao_diaria_status_geral_check CHECK ((status_geral = ANY (ARRAY['verde'::text, 'ambar'::text, 'vermelho'::text])));
ALTER TABLE public.situacao_diaria ADD CONSTRAINT situacao_diaria_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.situacao_diaria ADD CONSTRAINT situacao_diaria_pkey PRIMARY KEY (id);
ALTER TABLE public.situacao_diaria ADD CONSTRAINT situacao_diaria_campanha_id_data_key UNIQUE (campanha_id, data);
CREATE INDEX idx_situacao_diaria_campanha ON public.situacao_diaria USING btree (campanha_id, data DESC);

-- ---------- social_analytics ----------
CREATE TABLE public.social_analytics (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  plataforma text NOT NULL,
  periodo_inicio date,
  periodo_fim date,
  alcance_total integer DEFAULT 0,
  impressoes integer DEFAULT 0,
  engajamento_total integer DEFAULT 0,
  taxa_engajamento numeric(8,4) DEFAULT 0,
  curtidas integer DEFAULT 0,
  comentarios integer DEFAULT 0,
  compartilhamentos integer DEFAULT 0,
  cliques integer DEFAULT 0,
  custo_total numeric(10,2) DEFAULT 0,
  cpm numeric(10,2) DEFAULT 0,
  cpc numeric(10,2) DEFAULT 0,
  ctr numeric(8,4) DEFAULT 0,
  demograficos jsonb DEFAULT '{}'::jsonb,
  dados_brutos jsonb DEFAULT '[]'::jsonb,
  arquivo_nome text,
  arquivo_tipo text,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.social_analytics ADD CONSTRAINT social_analytics_arquivo_tipo_check CHECK ((arquivo_tipo = ANY (ARRAY['csv'::text, 'xlsx'::text, 'pdf'::text, 'outro'::text])));
ALTER TABLE public.social_analytics ADD CONSTRAINT social_analytics_plataforma_check CHECK ((plataforma = ANY (ARRAY['facebook'::text, 'instagram'::text, 'google_ads'::text, 'tiktok'::text, 'outro'::text])));
ALTER TABLE public.social_analytics ADD CONSTRAINT social_analytics_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.social_analytics ADD CONSTRAINT social_analytics_pkey PRIMARY KEY (id);
CREATE INDEX sa_campanha_idx ON public.social_analytics USING btree (campanha_id);
CREATE INDEX sa_periodo_idx ON public.social_analytics USING btree (periodo_inicio, periodo_fim);
CREATE INDEX sa_plataforma_idx ON public.social_analytics USING btree (plataforma);

-- ---------- spatial_ref_sys ----------
CREATE TABLE public.spatial_ref_sys (
  srid integer NOT NULL,
  auth_name character varying(256),
  auth_srid integer,
  srtext character varying(2048),
  proj4text character varying(2048)
);
ALTER TABLE public.spatial_ref_sys ADD CONSTRAINT spatial_ref_sys_srid_check CHECK (((srid > 0) AND (srid <= 998999)));
ALTER TABLE public.spatial_ref_sys ADD CONSTRAINT spatial_ref_sys_pkey PRIMARY KEY (srid);

-- ---------- tarefas ----------
CREATE TABLE public.tarefas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL,
  titulo text NOT NULL,
  descricao text,
  origem text NOT NULL DEFAULT 'manual'::text,
  origem_ref uuid,
  dossie_hash text,
  dono text,
  prazo date,
  status text NOT NULL DEFAULT 'aberta'::text,
  prioridade text NOT NULL DEFAULT 'media'::text,
  criado_por uuid NOT NULL DEFAULT auth.uid(),
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  concluido_em timestamp with time zone
);
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_prioridade_check CHECK ((prioridade = ANY (ARRAY['alta'::text, 'media'::text, 'baixa'::text])));
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_origem_check CHECK ((origem = ANY (ARRAY['manual'::text, 'ia_recomendacao'::text, 'situacao_diaria'::text])));
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_status_check CHECK ((status = ANY (ARRAY['aberta'::text, 'em_andamento'::text, 'concluida'::text, 'cancelada'::text])));
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_campanha_id_fkey FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE CASCADE;
ALTER TABLE public.tarefas ADD CONSTRAINT tarefas_pkey PRIMARY KEY (id);
CREATE INDEX idx_tarefas_campanha ON public.tarefas USING btree (campanha_id, status, prazo);

-- ---------- tse_candidatos ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_candidatos (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer,
  cd_cargo smallint NOT NULL,
  ds_cargo character varying(50),
  nr_candidato character varying(10),
  nm_candidato character varying(200) NOT NULL,
  nm_urna character varying(100),
  sg_partido character varying(20),
  nr_partido smallint,
  ds_situacao_candidatura character varying(50),
  ds_sit_tot_turno character varying(50),
  qt_votos_nominais integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.tse_candidatos ADD CONSTRAINT tse_candidatos_pkey PRIMARY KEY (id);
CREATE INDEX idx_cand_municipio ON public.tse_candidatos USING btree (cd_municipio, ano_eleicao);
CREATE INDEX idx_cand_partido ON public.tse_candidatos USING btree (sg_partido, ano_eleicao);
CREATE INDEX idx_cand_uf_ano ON public.tse_candidatos USING btree (sg_uf, ano_eleicao);

-- ---------- tse_comparecimento_zona ----------
CREATE TABLE public.tse_comparecimento_zona (
  ano_eleicao smallint NOT NULL,
  cd_tipo_eleicao smallint NOT NULL,
  cd_eleicao integer NOT NULL,
  nr_turno smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  nr_zona smallint NOT NULL,
  st_voto_em_transito boolean NOT NULL DEFAULT false,
  qt_aptos bigint NOT NULL,
  qt_comparecimento bigint NOT NULL,
  qt_abstencoes bigint NOT NULL,
  qt_secoes_principais integer NOT NULL,
  qt_secoes_agregadas integer NOT NULL,
  qt_secoes_nao_instaladas integer NOT NULL,
  qt_total_secoes integer NOT NULL,
  qt_eleitores_secoes_nao_instaladas integer NOT NULL,
  cargos_origem smallint[] NOT NULL,
  dt_geracao date,
  dt_ultima_totalizacao date,
  arquivo_origem text NOT NULL,
  arquivo_sha256 text NOT NULL,
  importado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_ano_check CHECK (((ano_eleicao >= 2000) AND (ano_eleicao <= 2100)));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_uf_check CHECK ((sg_uf ~ '^[A-Z]{2}$'::text));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_turno_check CHECK ((nr_turno > 0));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_sha256_check CHECK ((arquivo_sha256 ~ '^[0-9A-Fa-f]{64}$'::text));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_secoes_check CHECK (((qt_secoes_principais >= 0) AND (qt_secoes_agregadas >= 0) AND (qt_secoes_nao_instaladas >= 0) AND (qt_total_secoes >= 0) AND (qt_eleitores_secoes_nao_instaladas >= 0)));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_quantidades_check CHECK (((qt_aptos >= 0) AND (qt_comparecimento >= 0) AND (qt_abstencoes >= 0) AND (qt_comparecimento <= qt_aptos) AND (qt_abstencoes <= qt_aptos) AND (qt_aptos = (qt_comparecimento + qt_abstencoes))));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_cargos_check CHECK ((COALESCE(cardinality(cargos_origem), 0) > 0));
ALTER TABLE public.tse_comparecimento_zona ADD CONSTRAINT tse_comparecimento_zona_pkey PRIMARY KEY (ano_eleicao, cd_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, st_voto_em_transito);
CREATE INDEX idx_tse_comparecimento_zona_join ON public.tse_comparecimento_zona USING btree (sg_uf, ano_eleicao, nr_turno, cd_municipio, nr_zona) INCLUDE (qt_aptos, qt_comparecimento, qt_abstencoes);
CREATE INDEX idx_tse_comparecimento_zona_municipio ON public.tse_comparecimento_zona USING btree (sg_uf, ano_eleicao, cd_eleicao, nr_turno, cd_municipio);

-- ---------- tse_detalhe_zona ----------
CREATE TABLE public.tse_detalhe_zona (
  id bigint NOT NULL DEFAULT nextval('tse_detalhe_zona_id_seq'::regclass),
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  nr_zona integer NOT NULL,
  nr_turno smallint NOT NULL,
  cd_cargo smallint NOT NULL,
  ds_cargo text NOT NULL,
  qt_aptos integer NOT NULL DEFAULT 0,
  qt_comparecimento integer NOT NULL DEFAULT 0,
  qt_abstencoes integer NOT NULL DEFAULT 0,
  qt_votos_brancos integer NOT NULL DEFAULT 0,
  qt_votos_nulos integer NOT NULL DEFAULT 0,
  qt_votos_validos integer NOT NULL DEFAULT 0,
  qt_votos_nominais_validos integer NOT NULL DEFAULT 0,
  qt_votos_legenda_validos integer NOT NULL DEFAULT 0,
  qt_votos_anulados integer NOT NULL DEFAULT 0,
  qt_secoes integer NOT NULL DEFAULT 0,
  sg_uf character(2) NOT NULL DEFAULT 'SP'::bpchar,
  ano_eleicao integer NOT NULL DEFAULT 2022,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.tse_detalhe_zona ADD CONSTRAINT tse_detalhe_zona_pkey PRIMARY KEY (id);
CREATE INDEX idx_tse_detalhe_zona_ano ON public.tse_detalhe_zona USING btree (ano_eleicao);
CREATE INDEX idx_tse_detalhe_zona_cargo ON public.tse_detalhe_zona USING btree (cd_cargo, nr_turno);
CREATE INDEX idx_tse_detalhe_zona_mun ON public.tse_detalhe_zona USING btree (cd_municipio, nr_zona);

-- ---------- tse_eleitores_municipio ----------
CREATE TABLE public.tse_eleitores_municipio (
  cd_municipio text NOT NULL,
  sg_uf text,
  eleitores bigint NOT NULL
);
ALTER TABLE public.tse_eleitores_municipio ADD CONSTRAINT tse_eleitores_municipio_pkey PRIMARY KEY (cd_municipio);

-- ---------- tse_eleitores_zona ----------
CREATE TABLE public.tse_eleitores_zona (
  sg_uf text NOT NULL,
  ano_eleicao smallint NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  total_eleitores bigint NOT NULL
);
ALTER TABLE public.tse_eleitores_zona ADD CONSTRAINT tse_eleitores_zona_pkey PRIMARY KEY (sg_uf, ano_eleicao, cd_municipio, nr_zona);
CREATE INDEX idx_tez_uf_ano_mun_zona ON public.tse_eleitores_zona USING btree (sg_uf, ano_eleicao, cd_municipio, nr_zona);

-- ---------- tse_locais_votacao ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_locais_votacao (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nm_municipio character varying(200),
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nm_local character varying(300),
  ds_endereco text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  geo geography(Point,4326),
  qtd_secoes smallint DEFAULT 1,
  created_at timestamp with time zone DEFAULT now(),
  nr_local_votacao integer,
  nm_bairro text,
  fonte_arquivo text,
  fonte_linha integer,
  fonte_recurso text,
  fonte_url text,
  importado_em timestamp with time zone
);
ALTER TABLE public.tse_locais_votacao ADD CONSTRAINT ck_tse_local_identidade_oficial_positiva CHECK (((nr_secao IS NULL) OR ((nr_secao > 0) AND (nr_local_votacao > 0) AND (nr_zona > 0))));
ALTER TABLE public.tse_locais_votacao ADD CONSTRAINT ck_tse_local_proveniencia_oficial CHECK (((nr_local_votacao IS NULL) OR ((NULLIF(TRIM(BOTH FROM fonte_arquivo), ''::text) IS NOT NULL) AND (fonte_linha >= 2) AND (NULLIF(TRIM(BOTH FROM fonte_recurso), ''::text) IS NOT NULL) AND (NULLIF(TRIM(BOTH FROM fonte_url), ''::text) IS NOT NULL) AND (importado_em IS NOT NULL))));
ALTER TABLE public.tse_locais_votacao ADD CONSTRAINT tse_locais_votacao_pkey PRIMARY KEY (id);
CREATE INDEX idx_locais_geo ON public.tse_locais_votacao USING gist (geo);
CREATE INDEX idx_locais_uf ON public.tse_locais_votacao USING btree (sg_uf, cd_municipio);
CREATE INDEX idx_locais_zona ON public.tse_locais_votacao USING btree (nr_zona, sg_uf);
CREATE UNIQUE INDEX uq_tse_local_secao_oficial ON public.tse_locais_votacao USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, nr_secao, nr_local_votacao);

-- ---------- tse_perfil_bairro ----------
CREATE TABLE public.tse_perfil_bairro (
  ano_eleicao integer NOT NULL,
  sg_uf text NOT NULL,
  cd_municipio integer NOT NULL,
  nm_bairro text NOT NULL,
  ds_grau_escolaridade text NOT NULL,
  ds_faixa_etaria text NOT NULL,
  ds_raca_cor text NOT NULL,
  ds_genero text NOT NULL,
  qt_eleitores integer NOT NULL DEFAULT 0,
  fonte_arquivo text NOT NULL,
  metodo_agregacao text NOT NULL DEFAULT 'DETERMINISTICO_SECAO_LOCAL_BAIRRO'::text,
  importado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.tse_perfil_bairro ADD CONSTRAINT pk_tse_perfil_bairro PRIMARY KEY (ano_eleicao, sg_uf, cd_municipio, nm_bairro, ds_grau_escolaridade, ds_faixa_etaria, ds_raca_cor, ds_genero);

-- ---------- tse_perfil_eleitorado ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_perfil_eleitorado (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  ds_faixa_etaria character varying(30),
  ds_genero character varying(20),
  ds_grau_escolaridade character varying(50),
  qt_eleitores integer NOT NULL DEFAULT 0
);
ALTER TABLE public.tse_perfil_eleitorado ADD CONSTRAINT tse_perfil_eleitorado_pkey PRIMARY KEY (id);
CREATE INDEX idx_perfil_municipio ON public.tse_perfil_eleitorado USING btree (cd_municipio, ano_eleicao);
CREATE INDEX idx_perfil_zona ON public.tse_perfil_eleitorado USING btree (sg_uf, nr_zona, ano_eleicao);

-- ---------- tse_perfil_zona ----------
CREATE TABLE public.tse_perfil_zona (
  id bigint NOT NULL DEFAULT nextval('tse_perfil_zona_id_seq'::regclass),
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  nr_zona integer NOT NULL,
  qt_eleitores integer NOT NULL DEFAULT 0,
  qt_masculino integer NOT NULL DEFAULT 0,
  qt_feminino integer NOT NULL DEFAULT 0,
  qt_age_16_17 integer NOT NULL DEFAULT 0,
  qt_age_18_24 integer NOT NULL DEFAULT 0,
  qt_age_25_34 integer NOT NULL DEFAULT 0,
  qt_age_35_44 integer NOT NULL DEFAULT 0,
  qt_age_45_59 integer NOT NULL DEFAULT 0,
  qt_age_60_plus integer NOT NULL DEFAULT 0,
  qt_edu_fund_inc integer NOT NULL DEFAULT 0,
  qt_edu_fund integer NOT NULL DEFAULT 0,
  qt_edu_medio integer NOT NULL DEFAULT 0,
  qt_edu_superior integer NOT NULL DEFAULT 0,
  qt_biometria integer NOT NULL DEFAULT 0,
  qt_deficiencia integer NOT NULL DEFAULT 0,
  sg_uf character(2) NOT NULL DEFAULT 'SP'::bpchar,
  ano_eleicao integer NOT NULL DEFAULT 2022,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.tse_perfil_zona ADD CONSTRAINT tse_perfil_zona_pkey PRIMARY KEY (id);
CREATE INDEX idx_perfil_zona_ano ON public.tse_perfil_zona USING btree (ano_eleicao);
CREATE INDEX idx_perfil_zona_municipio ON public.tse_perfil_zona USING btree (cd_municipio);
CREATE INDEX idx_perfil_zona_uf ON public.tse_perfil_zona USING btree (sg_uf);

-- ---------- tse_prestacao_contas ----------
CREATE TABLE public.tse_prestacao_contas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  tipo character varying(20),
  valor numeric(12,2),
  ds_origem character varying(200),
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.tse_prestacao_contas ADD CONSTRAINT tse_prestacao_contas_pkey PRIMARY KEY (id);
CREATE INDEX idx_contas_candidato ON public.tse_prestacao_contas USING btree (nr_candidato, sg_uf, ano_eleicao);

-- ---------- tse_resultado_municipio_partido ----------
CREATE TABLE public.tse_resultado_municipio_partido (
  ano_eleicao smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  cd_cargo integer NOT NULL,
  ds_cargo text NOT NULL,
  sg_partido text NOT NULL,
  qt_votos bigint NOT NULL,
  fonte text NOT NULL DEFAULT 'TSE - Repositorio de Dados Eleitorais'::text,
  fonte_arquivo text NOT NULL,
  checksum_recorte text NOT NULL,
  status_dados text NOT NULL DEFAULT 'validado'::text,
  etl_run_id uuid,
  importado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.tse_resultado_municipio_partido ADD CONSTRAINT tse_resultado_municipio_partido_status_dados_check CHECK ((status_dados = 'validado'::text));
ALTER TABLE public.tse_resultado_municipio_partido ADD CONSTRAINT tse_resultado_municipio_partido_qt_votos_check CHECK ((qt_votos >= 0));
ALTER TABLE public.tse_resultado_municipio_partido ADD CONSTRAINT tse_resultado_municipio_partido_cd_cargo_fkey FOREIGN KEY (cd_cargo) REFERENCES dim_cargo_eleitoral(cd_cargo);
ALTER TABLE public.tse_resultado_municipio_partido ADD CONSTRAINT tse_resultado_municipio_partido_etl_run_id_fkey FOREIGN KEY (etl_run_id) REFERENCES etl_runs(id);
ALTER TABLE public.tse_resultado_municipio_partido ADD CONSTRAINT tse_resultado_municipio_partido_pkey PRIMARY KEY (ano_eleicao, sg_uf, cd_municipio, cd_cargo, sg_partido);
CREATE INDEX trmp_cargo_uf_ano_idx ON public.tse_resultado_municipio_partido USING btree (sg_uf, ano_eleicao, cd_cargo);
CREATE INDEX trmp_partido_idx ON public.tse_resultado_municipio_partido USING btree (sg_partido);

-- ---------- tse_resumo_sp_deputado_federal_2022 ----------
CREATE TABLE public.tse_resumo_sp_deputado_federal_2022 (
  sg_uf text,
  cd_municipio integer,
  nm_municipio text,
  ano_eleicao smallint,
  cd_cargo integer,
  ds_cargo text,
  eleitorado bigint,
  votos_validos bigint,
  volume_historico_bloco bigint,
  share_historico_bloco numeric,
  comparecimento_historico numeric,
  ranking_volume_historico bigint,
  ranking_share_historico bigint,
  fonte text,
  data_atualizacao integer,
  status_dados text
);

-- ---------- tse_secao_local_geo ----------
CREATE TABLE public.tse_secao_local_geo (
  ano_eleicao smallint NOT NULL,
  nr_turno smallint NOT NULL,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint NOT NULL,
  nr_local_votacao integer,
  local_votacao_id uuid,
  metodo_vinculo text NOT NULL,
  status_vinculo text NOT NULL,
  nm_local_resultado text,
  ds_endereco_resultado text,
  candidatos_local integer NOT NULL DEFAULT 0,
  atualizado_em timestamp with time zone NOT NULL DEFAULT now()
);
ALTER TABLE public.tse_secao_local_geo ADD CONSTRAINT tse_secao_local_geo_metodo_check CHECK ((metodo_vinculo = ANY (ARRAY['EXATO_NOME_ENDERECO'::text, 'FALLBACK_NOME_UNIVOCO'::text, 'NAO_VINCULADO'::text])));
ALTER TABLE public.tse_secao_local_geo ADD CONSTRAINT tse_secao_local_geo_status_check CHECK ((status_vinculo = ANY (ARRAY['VINCULADO'::text, 'PENDENTE_SEM_GEO'::text, 'AMBIGUO'::text, 'CONFLITO_FONTE'::text])));
ALTER TABLE public.tse_secao_local_geo ADD CONSTRAINT tse_secao_local_geo_vinculo_check CHECK (((status_vinculo <> 'VINCULADO'::text) OR (local_votacao_id IS NOT NULL)));
ALTER TABLE public.tse_secao_local_geo ADD CONSTRAINT tse_secao_local_geo_local_votacao_id_fkey FOREIGN KEY (local_votacao_id) REFERENCES tse_locais_votacao(id) ON DELETE RESTRICT;
ALTER TABLE public.tse_secao_local_geo ADD CONSTRAINT tse_secao_local_geo_pkey PRIMARY KEY (ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao);
CREATE INDEX idx_tse_secao_local_geo_local ON public.tse_secao_local_geo USING btree (local_votacao_id) WHERE (local_votacao_id IS NOT NULL);
CREATE INDEX idx_tse_secao_local_geo_status ON public.tse_secao_local_geo USING btree (ano_eleicao, sg_uf, cd_municipio, status_vinculo);

-- ---------- tse_votacao_2016 ----------
CREATE TABLE public.tse_votacao_2016 (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer NOT NULL DEFAULT 0,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text
);
ALTER TABLE public.tse_votacao_2016 ADD CONSTRAINT tse_votacao_2016_pkey PRIMARY KEY (id, ano_eleicao);
CREATE INDEX tse_votacao_2016_ano_eleicao_sg_uf_cd_municipio_nr_zona_sq__idx ON public.tse_votacao_2016 USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX tse_votacao_2016_cd_municipio_ano_eleicao_idx ON public.tse_votacao_2016 USING btree (cd_municipio, ano_eleicao);
CREATE INDEX tse_votacao_2016_nr_candidato_sg_uf_ano_eleicao_idx ON public.tse_votacao_2016 USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX tse_votacao_2016_sg_uf_ano_eleicao_cd_cargo_status_cargo_idx ON public.tse_votacao_2016 USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX tse_votacao_2016_sg_uf_nr_zona_ano_eleicao_idx ON public.tse_votacao_2016 USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX tse_votacao_2016_sg_uf_nr_zona_ano_eleicao_idx1 ON public.tse_votacao_2016 USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);

-- ---------- tse_votacao_2020 ----------
CREATE TABLE public.tse_votacao_2020 (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer NOT NULL DEFAULT 0,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text
);
ALTER TABLE public.tse_votacao_2020 ADD CONSTRAINT tse_votacao_2020_pkey PRIMARY KEY (id, ano_eleicao);
CREATE INDEX tse_votacao_2020_ano_eleicao_sg_uf_cd_municipio_nr_zona_sq__idx ON public.tse_votacao_2020 USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX tse_votacao_2020_cd_municipio_ano_eleicao_idx ON public.tse_votacao_2020 USING btree (cd_municipio, ano_eleicao);
CREATE INDEX tse_votacao_2020_nr_candidato_sg_uf_ano_eleicao_idx ON public.tse_votacao_2020 USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX tse_votacao_2020_sg_uf_ano_eleicao_cd_cargo_status_cargo_idx ON public.tse_votacao_2020 USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX tse_votacao_2020_sg_uf_nr_zona_ano_eleicao_idx ON public.tse_votacao_2020 USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX tse_votacao_2020_sg_uf_nr_zona_ano_eleicao_idx1 ON public.tse_votacao_2020 USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);

-- ---------- tse_votacao_2022 ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_votacao_2022 (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer NOT NULL DEFAULT 0,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text
);
ALTER TABLE public.tse_votacao_2022 ADD CONSTRAINT tse_votacao_2022_pkey PRIMARY KEY (id, ano_eleicao);
CREATE INDEX idx_tse_votacao_2022_rj_municipio_local_cover ON public.tse_votacao_2022 USING btree (cd_municipio) INCLUDE (nr_local_votacao) WHERE (sg_uf = 'RJ'::bpchar);
CREATE INDEX idx_votacao_2022_rj_local_backfill ON public.tse_votacao_2022 USING btree (cd_municipio, nr_zona, cd_cargo, sq_candidato, nr_turno, nr_secao) WHERE (sg_uf = 'RJ'::bpchar);
CREATE INDEX tse_votacao_2022_ano_eleicao_sg_uf_cd_municipio_nr_zona_sq__idx ON public.tse_votacao_2022 USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX tse_votacao_2022_cd_municipio_ano_eleicao_idx ON public.tse_votacao_2022 USING btree (cd_municipio, ano_eleicao);
CREATE INDEX tse_votacao_2022_nr_candidato_sg_uf_ano_eleicao_idx ON public.tse_votacao_2022 USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX tse_votacao_2022_sg_uf_ano_eleicao_cd_cargo_status_cargo_idx ON public.tse_votacao_2022 USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX tse_votacao_2022_sg_uf_nr_zona_ano_eleicao_idx ON public.tse_votacao_2022 USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX tse_votacao_2022_sg_uf_nr_zona_ano_eleicao_idx1 ON public.tse_votacao_2022 USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);

-- ---------- tse_votacao_2024 ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_votacao_2024 (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer NOT NULL DEFAULT 0,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text
);
ALTER TABLE public.tse_votacao_2024 ADD CONSTRAINT tse_votacao_2024_pkey PRIMARY KEY (id, ano_eleicao);
CREATE INDEX idx_tse_votacao_2024_pr_opt ON public.tse_votacao_2024 USING btree (sg_uf, cd_cargo, status_cargo);
CREATE INDEX idx_tse_votacao_2024_rj_municipio_local_cover ON public.tse_votacao_2024 USING btree (cd_municipio) INCLUDE (nr_local_votacao) WHERE (sg_uf = 'RJ'::bpchar);
CREATE INDEX idx_votacao_2024_rj_local_backfill ON public.tse_votacao_2024 USING btree (cd_municipio, nr_zona, cd_cargo, sq_candidato, nr_turno, nr_secao) WHERE (sg_uf = 'RJ'::bpchar);
CREATE INDEX tse_votacao_2024_ano_eleicao_sg_uf_cd_municipio_nr_zona_sq__idx ON public.tse_votacao_2024 USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX tse_votacao_2024_cd_municipio_ano_eleicao_idx ON public.tse_votacao_2024 USING btree (cd_municipio, ano_eleicao);
CREATE INDEX tse_votacao_2024_nr_candidato_sg_uf_ano_eleicao_idx ON public.tse_votacao_2024 USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX tse_votacao_2024_sg_uf_ano_eleicao_cd_cargo_status_cargo_idx ON public.tse_votacao_2024 USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX tse_votacao_2024_sg_uf_nr_zona_ano_eleicao_idx ON public.tse_votacao_2024 USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX tse_votacao_2024_sg_uf_nr_zona_ano_eleicao_idx1 ON public.tse_votacao_2024 USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);

-- ---------- tse_votacao_2026 ----------
CREATE TABLE public.tse_votacao_2026 (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer NOT NULL DEFAULT 0,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text
);
ALTER TABLE public.tse_votacao_2026 ADD CONSTRAINT tse_votacao_2026_pkey PRIMARY KEY (id, ano_eleicao);
CREATE INDEX tse_votacao_2026_ano_eleicao_sg_uf_cd_municipio_nr_zona_sq__idx ON public.tse_votacao_2026 USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX tse_votacao_2026_cd_municipio_ano_eleicao_idx ON public.tse_votacao_2026 USING btree (cd_municipio, ano_eleicao);
CREATE INDEX tse_votacao_2026_nr_candidato_sg_uf_ano_eleicao_idx ON public.tse_votacao_2026 USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX tse_votacao_2026_sg_uf_ano_eleicao_cd_cargo_status_cargo_idx ON public.tse_votacao_2026 USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX tse_votacao_2026_sg_uf_nr_zona_ano_eleicao_idx ON public.tse_votacao_2026 USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX tse_votacao_2026_sg_uf_nr_zona_ano_eleicao_idx1 ON public.tse_votacao_2026 USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);

-- ---------- tse_votacao_zona ----------
CREATE TABLE public.tse_votacao_zona (
  id bigint NOT NULL DEFAULT nextval('tse_votacao_zona_id_seq'::regclass),
  cd_municipio integer NOT NULL,
  nm_municipio text NOT NULL,
  nr_zona integer NOT NULL,
  nr_turno smallint NOT NULL,
  cd_cargo smallint NOT NULL,
  ds_cargo text NOT NULL,
  nr_partido integer NOT NULL,
  sg_partido text NOT NULL,
  nm_partido text NOT NULL,
  total_votos bigint NOT NULL DEFAULT 0,
  total_candidatos integer NOT NULL DEFAULT 0,
  sg_uf character(2) NOT NULL DEFAULT 'SP'::bpchar,
  ano_eleicao integer NOT NULL DEFAULT 2022,
  created_at timestamp with time zone DEFAULT now()
);
ALTER TABLE public.tse_votacao_zona ADD CONSTRAINT tse_votacao_zona_pkey PRIMARY KEY (id);
CREATE INDEX idx_tse_votacao_zona_cargo ON public.tse_votacao_zona USING btree (cd_cargo, nr_turno);
CREATE INDEX idx_tse_votacao_zona_mun_zona ON public.tse_votacao_zona USING btree (cd_municipio, nr_zona);
CREATE INDEX idx_tse_votacao_zona_partido ON public.tse_votacao_zona USING btree (sg_partido);
CREATE INDEX idx_tse_votacao_zona_uf ON public.tse_votacao_zona USING btree (sg_uf);

-- ---------- tse_votos_candidato_uf_cargo ----------
CREATE TABLE public.tse_votos_candidato_uf_cargo (
  sg_uf text NOT NULL,
  cd_cargo integer NOT NULL,
  sq_candidato bigint NOT NULL,
  tot_votos bigint NOT NULL
);
ALTER TABLE public.tse_votos_candidato_uf_cargo ADD CONSTRAINT tse_votos_candidato_uf_cargo_pkey PRIMARY KEY (sg_uf, cd_cargo, sq_candidato);

-- ---------- tse_votos_zona_candidato ----------  -- [TABELA BRUTA TSE — so estrutura, dados no backup via pg_dump]
CREATE TABLE public.tse_votos_zona_candidato (
  sg_uf text NOT NULL,
  cd_cargo smallint NOT NULL,
  ano_eleicao smallint NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_candidato text NOT NULL,
  sg_partido text,
  tot_votos bigint NOT NULL,
  nr_turno smallint NOT NULL,
  sq_candidato bigint NOT NULL,
  nm_candidato text,
  nm_municipio text
);
ALTER TABLE public.tse_votos_zona_candidato ADD CONSTRAINT tse_votos_zona_candidato_pkey PRIMARY KEY (sg_uf, cd_cargo, ano_eleicao, nr_turno, cd_municipio, nr_zona, sq_candidato, nr_candidato);
CREATE INDEX idx_tvzc_candidatura ON public.tse_votos_zona_candidato USING btree (sg_uf, ano_eleicao, cd_cargo, cd_municipio, sq_candidato);
CREATE INDEX idx_tvzc_uf_cargo_municipio_zona ON public.tse_votos_zona_candidato USING btree (sg_uf, cd_cargo, cd_municipio, nr_zona);

-- ---------- vollare_campaigns ----------
CREATE TABLE public.vollare_campaigns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  nome_campanha character varying(255) NOT NULL,
  status character varying(50) DEFAULT 'PLANNING'::character varying,
  owner_id uuid
);
ALTER TABLE public.vollare_campaigns ADD CONSTRAINT vollare_campaigns_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);
ALTER TABLE public.vollare_campaigns ADD CONSTRAINT vollare_campaigns_pkey PRIMARY KEY (id);

-- ---------- vollare_candidates ----------
CREATE TABLE public.vollare_candidates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  nm_completo character varying(255) NOT NULL,
  nm_urna character varying(255) NOT NULL,
  ds_cargo character varying(100),
  nr_candidato character varying(10),
  sg_partido character varying(10),
  sg_uf character(2),
  cd_municipio integer,
  regioes_prioritarias jsonb DEFAULT '[]'::jsonb,
  ds_biografia text,
  ds_trajetoria text,
  cargos_anteriores jsonb DEFAULT '[]'::jsonb,
  realizacoes jsonb DEFAULT '[]'::jsonb,
  bandeiras jsonb DEFAULT '[]'::jsonb,
  propostas jsonb DEFAULT '[]'::jsonb,
  temas_dominio jsonb DEFAULT '[]'::jsonb,
  temas_sensiveis jsonb DEFAULT '[]'::jsonb
);
ALTER TABLE public.vollare_candidates ADD CONSTRAINT vollare_candidates_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES vollare_campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.vollare_candidates ADD CONSTRAINT vollare_candidates_pkey PRIMARY KEY (id);
