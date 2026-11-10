-- ============================================================
-- RADAR ELEITORAL — BACKUP DO MOTOR (RLS Policies)
-- Projeto: oshiovjmopuyrxzborli
-- 108 tabelas com RLS habilitado, 104 policies
-- Gerado via pg_policies / pg_class.relrowsecurity
-- ============================================================

-- ---------- ENABLE ROW LEVEL SECURITY ----------
ALTER TABLE public."_audit_scores_beny_pre_075" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."_audit_scores_beny_pre_080" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."access_activation_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."access_activation_attempts" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."access_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."access_keys" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."account_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."account_plans" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."account_usage_alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."account_usage_alerts" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."account_usage_monthly" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."account_usage_monthly" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."agendas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."audit_logs" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."backtest_execucoes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."backtest_metricas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."backtest_resultados_territorio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."beny_mapa_atuacao_2026" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."campaign_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."campaign_members" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."campanha_territorios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."campanhas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."candidato_concorrentes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."candidato_identidades_eleitorais" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."candidato_perfil" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."cobertura_uf" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."collector_config" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."collector_daily_budget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."collector_domain_health" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."collector_fetch_cache" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."collector_run_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."crisis_alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."crisis_alerts" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."datasus_indicadores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."decisoes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."decisoes" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."dim_cargo_eleitoral" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."dim_vagas_eletivas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."diretor_ia_queries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."diretor_ia_query_sources" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."diretor_ia_responses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."dossie_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."dossie_snapshots" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."etl_rejected_rows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."etl_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."facebook_observer_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."facebook_observer_sessions" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."fontes_monitoramento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."fontes_monitoramento" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."funil_apoiadores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."funil_campanha_semanal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ia_cache" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ibge_indicadores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ibge_municipios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."incidente_decisoes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."incidente_evidencias" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."incidentes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."inteligencia_territorial" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."interacoes_campo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."is_eleitoral_cache" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."liderancas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."metas_campanha" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."metas_territoriais" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."metas_territorio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."midia_testes_territoriais" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."modelos_score" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."monitored_terms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."monitored_terms" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."monitoring_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."monitoring_jobs" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."municipios_correspondencia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."mv_resumo_municipio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."noticias_monitoramento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."noticias_monitoramento" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."partidos_espectro" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_customers" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."payment_entitlements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_entitlements" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."payment_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_orders" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."payment_webhook_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payment_webhook_events" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."plan_catalog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."plan_catalog" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."planos_resposta_incidente" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."platform_admins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."platform_admins" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."poi_osm" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."radar_diagnosticos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."radar_news_feed" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."radar_social_feed" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."recomendacoes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."relatorios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."relatorios_semanais_campanha" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."reputation_mentions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."reputation_mentions" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."rj_decisao_territorial_snapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."score_evidencias" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."score_execucoes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."score_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."scores_territoriais" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."situacao_diaria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."situacao_diaria" FORCE ROW LEVEL SECURITY;
ALTER TABLE public."social_analytics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tarefas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_candidatos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_comparecimento_zona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_detalhe_zona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_eleitores_municipio" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_eleitores_zona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_locais_votacao" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_perfil_bairro" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_perfil_eleitorado" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_perfil_zona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_prestacao_contas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_resultado_municipio_partido" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_resumo_sp_deputado_federal_2022" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_secao_local_geo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_2016" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_2020" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_2022" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_2024" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_2026" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votacao_zona" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votos_candidato_uf_cargo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tse_votos_zona_candidato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."vollare_campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."vollare_candidates" ENABLE ROW LEVEL SECURITY;

-- ---------- CREATE POLICY ----------

-- Tabela: account_plans
CREATE POLICY "account_plans_read_own" ON public."account_plans"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((user_id = auth.uid()));

-- Tabela: account_usage_alerts
CREATE POLICY "account_usage_alerts_read_own" ON public."account_usage_alerts"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((user_id = auth.uid()));

-- Tabela: account_usage_monthly
CREATE POLICY "account_usage_read_own" ON public."account_usage_monthly"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((user_id = auth.uid()));

-- Tabela: agendas
CREATE POLICY "agendas_member" ON public."agendas"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = agendas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = agendas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = agendas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = agendas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: audit_logs
CREATE POLICY "audit_logs_admin_read" ON public."audit_logs"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((((campanha_id IS NULL) AND (user_id = auth.uid())) OR ((campanha_id IS NOT NULL) AND (user_campaign_role(campanha_id) = 'admin'::text))));

-- Tabela: campaign_members
CREATE POLICY "campaign_members_manage" ON public."campaign_members"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campanha_id) = 'admin'::text))
  WITH CHECK ((user_campaign_role(campanha_id) = 'admin'::text));
CREATE POLICY "campaign_members_read" ON public."campaign_members"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: campanha_territorios
CREATE POLICY "territorios_edicao_administrada" ON public."campanha_territorios"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)))
  WITH CHECK ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)));
CREATE POLICY "territorios_leitura_propria" ON public."campanha_territorios"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: campanhas
CREATE POLICY "campaigns_member_read" ON public."campanhas"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM campaign_members
  WHERE ((campaign_members.campanha_id = campanhas.id) AND (campaign_members.user_id = auth.uid()) AND (campaign_members.ativo = true))))));
CREATE POLICY "campanhas_own" ON public."campanhas"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((auth.uid() = user_id));
CREATE POLICY "campanhas_platform_admin_all" ON public."campanhas"
  AS PERMISSIVE FOR ALL
  TO public
  USING (is_platform_admin())
  WITH CHECK (is_platform_admin());

-- Tabela: candidato_concorrentes
CREATE POLICY "Usuarios gerenciam concorrentes das proprias campanhas" ON public."candidato_concorrentes"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))))
  WITH CHECK ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));
CREATE POLICY "Usuarios veem concorrentes das proprias campanhas" ON public."candidato_concorrentes"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));

-- Tabela: candidato_identidades_eleitorais
CREATE POLICY "candidato_identidades_eleitorais_member_select" ON public."candidato_identidades_eleitorais"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = candidato_identidades_eleitorais.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = candidato_identidades_eleitorais.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: candidato_perfil
CREATE POLICY "candidato_perfil_edicao_administrada" ON public."candidato_perfil"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)))
  WITH CHECK ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)));
CREATE POLICY "candidato_perfil_leitura_propria" ON public."candidato_perfil"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: cobertura_uf
CREATE POLICY "cobertura_read" ON public."cobertura_uf"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: crisis_alerts
CREATE POLICY "crisis_alerts_mutate_own" ON public."crisis_alerts"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text])))
  WITH CHECK ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text])));
CREATE POLICY "crisis_alerts_read_own" ON public."crisis_alerts"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campaign_id));

-- Tabela: decisoes
CREATE POLICY "decisoes_insert_own" ON public."decisoes"
  AS PERMISSIVE FOR INSERT
  TO authenticated
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = decisoes.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = decisoes.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo)))));
CREATE POLICY "decisoes_read_own" ON public."decisoes"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = decisoes.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = decisoes.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: diretor_ia_queries
CREATE POLICY "diretor_ia_queries_insert_own" ON public."diretor_ia_queries"
  AS PERMISSIVE FOR INSERT
  TO public
  WITH CHECK ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));
CREATE POLICY "diretor_ia_queries_read_own" ON public."diretor_ia_queries"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));

-- Tabela: diretor_ia_query_sources
CREATE POLICY "diretor_ia_query_sources_insert_own" ON public."diretor_ia_query_sources"
  AS PERMISSIVE FOR INSERT
  TO public
  WITH CHECK ((query_id IN ( SELECT q.id
   FROM (diretor_ia_queries q
     JOIN campanhas c ON ((c.id = q.campanha_id)))
  WHERE (c.user_id = auth.uid()))));
CREATE POLICY "diretor_ia_query_sources_read_own" ON public."diretor_ia_query_sources"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((query_id IN ( SELECT q.id
   FROM (diretor_ia_queries q
     JOIN campanhas c ON ((c.id = q.campanha_id)))
  WHERE (c.user_id = auth.uid()))));

-- Tabela: diretor_ia_responses
CREATE POLICY "diretor_ia_responses_insert_own" ON public."diretor_ia_responses"
  AS PERMISSIVE FOR INSERT
  TO public
  WITH CHECK ((query_id IN ( SELECT q.id
   FROM (diretor_ia_queries q
     JOIN campanhas c ON ((c.id = q.campanha_id)))
  WHERE (c.user_id = auth.uid()))));
CREATE POLICY "diretor_ia_responses_read_own" ON public."diretor_ia_responses"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((query_id IN ( SELECT q.id
   FROM (diretor_ia_queries q
     JOIN campanhas c ON ((c.id = q.campanha_id)))
  WHERE (c.user_id = auth.uid()))));

-- Tabela: dossie_snapshots
CREATE POLICY "dossie_snapshots_insert_own" ON public."dossie_snapshots"
  AS PERMISSIVE FOR INSERT
  TO authenticated
  WITH CHECK (user_has_campaign_access(campanha_id));
CREATE POLICY "dossie_snapshots_owner_read" ON public."dossie_snapshots"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((campanha_id IN ( SELECT c.id
   FROM campanhas c
  WHERE (c.user_id = auth.uid()))));
CREATE POLICY "dossie_snapshots_read_own" ON public."dossie_snapshots"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: facebook_observer_sessions
CREATE POLICY "facebook_observer_sessions_member" ON public."facebook_observer_sessions"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((campanha_id IS NULL) OR (EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = facebook_observer_sessions.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = facebook_observer_sessions.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((campanha_id IS NULL) OR (EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = facebook_observer_sessions.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = facebook_observer_sessions.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));
CREATE POLICY "fb_sessions_superadmin" ON public."facebook_observer_sessions"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((((auth.jwt() -> 'app_metadata'::text) ->> 'role'::text) = 'superadmin'::text));

-- Tabela: feature_flags
CREATE POLICY "feature_flags_admin_write" ON public."feature_flags"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (is_platform_admin())
  WITH CHECK (is_platform_admin());
CREATE POLICY "feature_flags_read" ON public."feature_flags"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: fontes_monitoramento
CREATE POLICY "fontes_authenticated_read" ON public."fontes_monitoramento"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: funil_apoiadores
CREATE POLICY "funil_apoiadores_via_campanha" ON public."funil_apoiadores"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = funil_apoiadores.campanha_id) AND (c.user_id = auth.uid())))));

-- Tabela: funil_campanha_semanal
CREATE POLICY "funil_campanha_semanal_member" ON public."funil_campanha_semanal"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = funil_campanha_semanal.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = funil_campanha_semanal.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = funil_campanha_semanal.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = funil_campanha_semanal.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: ia_cache
CREATE POLICY "ia_cache_member_insert" ON public."ia_cache"
  AS PERMISSIVE FOR INSERT
  TO authenticated
  WITH CHECK (((auth.uid() = user_id) AND (user_has_campaign_access(campaign_id) OR is_platform_admin())));
CREATE POLICY "ia_cache_member_read" ON public."ia_cache"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((auth.uid() = user_id) AND (user_has_campaign_access(campaign_id) OR is_platform_admin())));

-- Tabela: ibge_indicadores
CREATE POLICY "leitura autenticada" ON public."ibge_indicadores"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: ibge_municipios
CREATE POLICY "leitura autenticada" ON public."ibge_municipios"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: incidente_decisoes
CREATE POLICY "incidente_decisoes_criar_propria_campanha" ON public."incidente_decisoes"
  AS PERMISSIVE FOR INSERT
  TO authenticated
  WITH CHECK ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = incidente_decisoes.incidente_id) AND (user_campaign_role(i.campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text]))))));
CREATE POLICY "incidente_decisoes_ler_propria_campanha" ON public."incidente_decisoes"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = incidente_decisoes.incidente_id) AND user_has_campaign_access(i.campanha_id)))));

-- Tabela: incidente_evidencias
CREATE POLICY "incidente_evidencias_gerir_propria_campanha" ON public."incidente_evidencias"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = incidente_evidencias.incidente_id) AND (user_campaign_role(i.campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text]))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = incidente_evidencias.incidente_id) AND (user_campaign_role(i.campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text]))))));
CREATE POLICY "incidente_evidencias_ler_propria_campanha" ON public."incidente_evidencias"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = incidente_evidencias.incidente_id) AND user_has_campaign_access(i.campanha_id)))));

-- Tabela: incidentes
CREATE POLICY "incidentes_gerir_propria_campanha" ON public."incidentes"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text])))
  WITH CHECK ((user_campaign_role(campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text])));
CREATE POLICY "incidentes_ler_propria_campanha" ON public."incidentes"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: inteligencia_territorial
CREATE POLICY "intel_insert_own" ON public."inteligencia_territorial"
  AS PERMISSIVE FOR INSERT
  TO public
  WITH CHECK ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));
CREATE POLICY "intel_read_own" ON public."inteligencia_territorial"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));

-- Tabela: liderancas
CREATE POLICY "liderancas_member" ON public."liderancas"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = liderancas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = liderancas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = liderancas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = liderancas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: metas_campanha
CREATE POLICY "metas_campanha_member" ON public."metas_campanha"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = metas_campanha.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = metas_campanha.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = metas_campanha.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = metas_campanha.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: metas_territoriais
CREATE POLICY "metas_territoriais_via_campanha" ON public."metas_territoriais"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = metas_territoriais.campanha_id) AND (c.user_id = auth.uid())))));

-- Tabela: metas_territorio
CREATE POLICY "metas_territorio_member" ON public."metas_territorio"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = metas_territorio.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = metas_territorio.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = metas_territorio.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = metas_territorio.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: midia_testes_territoriais
CREATE POLICY "midia_testes_territoriais_member" ON public."midia_testes_territoriais"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = midia_testes_territoriais.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = midia_testes_territoriais.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = midia_testes_territoriais.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = midia_testes_territoriais.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: modelos_score
CREATE POLICY "modelos_score_read" ON public."modelos_score"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: monitored_terms
CREATE POLICY "monitored_terms_mutate_own" ON public."monitored_terms"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text])))
  WITH CHECK ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text])));
CREATE POLICY "monitored_terms_read_own" ON public."monitored_terms"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campaign_id));

-- Tabela: monitoring_jobs
CREATE POLICY "monitoring_jobs_mutate_own" ON public."monitoring_jobs"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text])))
  WITH CHECK ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text])));
CREATE POLICY "monitoring_jobs_read_own" ON public."monitoring_jobs"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campaign_id));

-- Tabela: municipios_correspondencia
CREATE POLICY "leitura autenticada" ON public."municipios_correspondencia"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: noticias_monitoramento
CREATE POLICY "noticias_read" ON public."noticias_monitoramento"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: partidos_espectro
CREATE POLICY "partidos_espectro_authenticated_read" ON public."partidos_espectro"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: plan_catalog
CREATE POLICY "plan_catalog_public_read" ON public."plan_catalog"
  AS PERMISSIVE FOR SELECT
  TO public
  USING ((active = true));

-- Tabela: planos_resposta_incidente
CREATE POLICY "planos_resposta_gerir_propria_campanha" ON public."planos_resposta_incidente"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = planos_resposta_incidente.incidente_id) AND (user_campaign_role(i.campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text]))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = planos_resposta_incidente.incidente_id) AND (user_campaign_role(i.campanha_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text, 'juridico'::text]))))));
CREATE POLICY "planos_resposta_ler_propria_campanha" ON public."planos_resposta_incidente"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM incidentes i
  WHERE ((i.id = planos_resposta_incidente.incidente_id) AND user_has_campaign_access(i.campanha_id)))));

-- Tabela: platform_admins
CREATE POLICY "platform_admins_read_own" ON public."platform_admins"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((user_id = auth.uid()) AND (ativo = true)));

-- Tabela: poi_osm
CREATE POLICY "poi_osm_authenticated_read" ON public."poi_osm"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: radar_diagnosticos
CREATE POLICY "deny_all_radar_diagnosticos" ON public."radar_diagnosticos"
  AS PERMISSIVE FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Tabela: radar_news_feed
CREATE POLICY "Service Role Full Access - radar_news_feed" ON public."radar_news_feed"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((auth.role() = 'service_role'::text));

-- Tabela: radar_social_feed
CREATE POLICY "Service Role Full Access - radar_social_feed" ON public."radar_social_feed"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((auth.role() = 'service_role'::text));

-- Tabela: recomendacoes
CREATE POLICY "recom_via_campanha" ON public."recomendacoes"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = recomendacoes.campanha_id) AND (c.user_id = auth.uid())))));

-- Tabela: relatorios
CREATE POLICY "relat_via_campanha" ON public."relatorios"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = relatorios.campanha_id) AND (c.user_id = auth.uid())))));

-- Tabela: relatorios_semanais_campanha
CREATE POLICY "relatorios_semanais_campanha_member" ON public."relatorios_semanais_campanha"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = relatorios_semanais_campanha.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = relatorios_semanais_campanha.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: reputation_mentions
CREATE POLICY "reputation_mentions_mutate_own" ON public."reputation_mentions"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text])))
  WITH CHECK ((user_campaign_role(campaign_id) = ANY (ARRAY['admin'::text, 'coordenador'::text, 'marketing'::text])));
CREATE POLICY "reputation_mentions_read_own" ON public."reputation_mentions"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campaign_id));

-- Tabela: rj_decisao_territorial_snapshot
CREATE POLICY "rj_snapshot_authenticated_read" ON public."rj_decisao_territorial_snapshot"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: score_evidencias
CREATE POLICY "score_evid_owner" ON public."score_evidencias"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING ((score_snapshot_id IN ( SELECT s.id
   FROM (score_snapshots s
     JOIN campanhas c ON ((c.id = s.campanha_id)))
  WHERE (c.user_id = auth.uid()))));

-- Tabela: score_execucoes
CREATE POLICY "score_execucoes_member" ON public."score_execucoes"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((campanha_id IS NULL) OR (EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = score_execucoes.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = score_execucoes.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: score_snapshots
CREATE POLICY "score_snapshots_member" ON public."score_snapshots"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = score_snapshots.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = score_snapshots.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: scores_territoriais
CREATE POLICY "scores_edicao_administrada" ON public."scores_territoriais"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)))
  WITH CHECK ((is_platform_admin() OR (user_campaign_role(campanha_id) = 'admin'::text)));
CREATE POLICY "scores_leitura_propria" ON public."scores_territoriais"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (user_has_campaign_access(campanha_id));

-- Tabela: situacao_diaria
CREATE POLICY "situacao_diaria_insert_own" ON public."situacao_diaria"
  AS PERMISSIVE FOR INSERT
  TO authenticated
  WITH CHECK ((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = situacao_diaria.campanha_id) AND (c.user_id = auth.uid())))));
CREATE POLICY "situacao_diaria_read_own" ON public."situacao_diaria"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = situacao_diaria.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = situacao_diaria.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: social_analytics
CREATE POLICY "usuario_ve_propria_campanha" ON public."social_analytics"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((campanha_id IN ( SELECT campanhas.id
   FROM campanhas
  WHERE (campanhas.user_id = auth.uid()))));

-- Tabela: tarefas
CREATE POLICY "tarefas_member" ON public."tarefas"
  AS PERMISSIVE FOR ALL
  TO authenticated
  USING (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = tarefas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = tarefas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()))
  WITH CHECK (((EXISTS ( SELECT 1
   FROM campanhas c
  WHERE ((c.id = tarefas.campanha_id) AND (c.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM campaign_members cm
  WHERE ((cm.campanha_id = tarefas.campanha_id) AND (cm.user_id = auth.uid()) AND cm.ativo))) OR is_platform_admin()));

-- Tabela: tse_candidatos
CREATE POLICY "tse_candidatos_authenticated_read" ON public."tse_candidatos"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_comparecimento_zona
CREATE POLICY "tse_comparecimento_zona_select_authenticated" ON public."tse_comparecimento_zona"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_detalhe_zona
CREATE POLICY "Dados detalhe são públicos" ON public."tse_detalhe_zona"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);
CREATE POLICY "public_read" ON public."tse_detalhe_zona"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);

-- Tabela: tse_eleitores_municipio
CREATE POLICY "leitura autenticada" ON public."tse_eleitores_municipio"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_eleitores_zona
CREATE POLICY "leitura autenticada" ON public."tse_eleitores_zona"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_locais_votacao
CREATE POLICY "tse_locais_select_authenticated" ON public."tse_locais_votacao"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_perfil_zona
CREATE POLICY "public_read" ON public."tse_perfil_zona"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);

-- Tabela: tse_resultado_municipio_partido
CREATE POLICY "tse_resultado_municipio_partido_public_read" ON public."tse_resultado_municipio_partido"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);

-- Tabela: tse_secao_local_geo
CREATE POLICY "tse_secao_local_geo_authenticated_read" ON public."tse_secao_local_geo"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_votacao_2024
CREATE POLICY "tse_votacao_2024_select_authenticated" ON public."tse_votacao_2024"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_votacao_secao
CREATE POLICY "tse_votacao_secao_select_authenticated" ON public."tse_votacao_secao"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_votacao_zona
CREATE POLICY "Dados eleitorais são públicos" ON public."tse_votacao_zona"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);
CREATE POLICY "public_read" ON public."tse_votacao_zona"
  AS PERMISSIVE FOR SELECT
  TO public
  USING (true);

-- Tabela: tse_votos_candidato_uf_cargo
CREATE POLICY "leitura autenticada" ON public."tse_votos_candidato_uf_cargo"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: tse_votos_zona_candidato
CREATE POLICY "leitura autenticada" ON public."tse_votos_zona_candidato"
  AS PERMISSIVE FOR SELECT
  TO authenticated
  USING (true);

-- Tabela: vollare_campaigns
CREATE POLICY "Service Role Full Access - vollare_campaigns" ON public."vollare_campaigns"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((auth.role() = 'service_role'::text));

-- Tabela: vollare_candidates
CREATE POLICY "Service Role Full Access - vollare_candidates" ON public."vollare_candidates"
  AS PERMISSIVE FOR ALL
  TO public
  USING ((auth.role() = 'service_role'::text));