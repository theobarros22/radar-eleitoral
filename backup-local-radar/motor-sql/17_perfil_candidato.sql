CREATE TABLE IF NOT EXISTS public.campanha_perfis (
    campanha_id uuid PRIMARY KEY REFERENCES public.campanhas(id) ON DELETE CASCADE,
    biografia text,
    base_eleitoral_descricao text,
    base_eleitoral_fonte text,
    atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campanha_perfil_historico (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
    campo text NOT NULL,
    valor_anterior jsonb,
    valor_novo jsonb,
    alterado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campanha_perfil_historico_campanha 
    ON public.campanha_perfil_historico(campanha_id, alterado_em DESC);

CREATE OR REPLACE FUNCTION public.fn_radar2_perfil_campanha(p_campanha_id uuid)
RETURNS TABLE(
    nome_urna text,
    url_foto text,
    links_redes jsonb,
    biografia text,
    base_eleitoral_descricao text,
    base_eleitoral_fonte text,
    meta_votos integer,
    orcamento numeric
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
    SELECT 
        c.nome_urna,
        c.url_foto,
        COALESCE(c.links_redes, '{}'::jsonb),
        p.biografia,
        p.base_eleitoral_descricao,
        p.base_eleitoral_fonte,
        c.meta_votos,
        c.orcamento
    FROM public.campanhas c
    LEFT JOIN public.campanha_perfis p ON p.campanha_id = c.id
    WHERE c.id = p_campanha_id;
$$;

DROP FUNCTION IF EXISTS public.fn_radar2_salvar_perfil_campanha(uuid, text, text, jsonb, text, text, text, integer, numeric);

CREATE OR REPLACE FUNCTION public.fn_radar2_salvar_perfil_campanha(
    p_campanha_id uuid,
    p_nome_urna text,
    p_url_foto text,
    p_links_redes jsonb,
    p_biografia text,
    p_base text,
    p_fonte text,
    p_meta integer,
    p_orcamento numeric
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
    v_old_c public.campanhas%ROWTYPE;
    v_old_p public.campanha_perfis%ROWTYPE;
    v_new_nome text := NULLIF(trim(p_nome_urna), '');
    v_new_foto text := NULLIF(trim(p_url_foto), '');
    v_new_redes jsonb;
    v_new_bio text := NULLIF(trim(p_biografia), '');
    v_new_base text := NULLIF(trim(p_base), '');
    v_new_fonte text := NULLIF(trim(p_fonte), '');
    v_new_meta integer := p_meta;
    v_new_orcamento numeric := p_orcamento;
BEGIN
    SELECT * INTO v_old_c FROM public.campanhas WHERE id = p_campanha_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'campanha inexistente';
    END IF;

    SELECT * INTO v_old_p FROM public.campanha_perfis WHERE campanha_id = p_campanha_id;

    v_new_redes := COALESCE(v_old_c.links_redes, '{}'::jsonb) || COALESCE(p_links_redes, '{}'::jsonb);

    -- Diffs audit logging
    IF v_old_c.nome_urna IS DISTINCT FROM v_new_nome THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'nome_urna', to_jsonb(v_old_c.nome_urna), to_jsonb(v_new_nome));
    END IF;

    IF v_old_c.url_foto IS DISTINCT FROM v_new_foto THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'url_foto', to_jsonb(v_old_c.url_foto), to_jsonb(v_new_foto));
    END IF;

    IF COALESCE(v_old_c.links_redes, '{}'::jsonb) IS DISTINCT FROM v_new_redes THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'links_redes', COALESCE(v_old_c.links_redes, '{}'::jsonb), v_new_redes);
    END IF;

    IF v_old_c.meta_votos IS DISTINCT FROM v_new_meta THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'meta_votos', to_jsonb(v_old_c.meta_votos), to_jsonb(v_new_meta));
    END IF;

    IF v_old_c.orcamento IS DISTINCT FROM v_new_orcamento THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'orcamento', to_jsonb(v_old_c.orcamento), to_jsonb(v_new_orcamento));
    END IF;

    IF v_old_p.biografia IS DISTINCT FROM v_new_bio THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'biografia', to_jsonb(v_old_p.biografia), to_jsonb(v_new_bio));
    END IF;

    IF v_old_p.base_eleitoral_descricao IS DISTINCT FROM v_new_base THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'base_eleitoral_descricao', to_jsonb(v_old_p.base_eleitoral_descricao), to_jsonb(v_new_base));
    END IF;

    IF v_old_p.base_eleitoral_fonte IS DISTINCT FROM v_new_fonte THEN
        INSERT INTO public.campanha_perfil_historico(campanha_id, campo, valor_anterior, valor_novo)
        VALUES (p_campanha_id, 'base_eleitoral_fonte', to_jsonb(v_old_p.base_eleitoral_fonte), to_jsonb(v_new_fonte));
    END IF;

    -- Update campanhas
    UPDATE public.campanhas
    SET nome_urna = v_new_nome,
        url_foto = v_new_foto,
        links_redes = v_new_redes,
        meta_votos = v_new_meta,
        orcamento = v_new_orcamento,
        updated_at = now()
    WHERE id = p_campanha_id;

    -- Upsert campanha_perfis
    INSERT INTO public.campanha_perfis(campanha_id, biografia, base_eleitoral_descricao, base_eleitoral_fonte, atualizado_em)
    VALUES (p_campanha_id, v_new_bio, v_new_base, v_new_fonte, now())
    ON CONFLICT (campanha_id) DO UPDATE
    SET biografia = EXCLUDED.biografia,
        base_eleitoral_descricao = EXCLUDED.base_eleitoral_descricao,
        base_eleitoral_fonte = EXCLUDED.base_eleitoral_fonte,
        atualizado_em = now();

    RETURN jsonb_build_object('success', true, 'campanha_id', p_campanha_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_radar2_historico_perfil_campanha(p_campanha_id uuid)
RETURNS TABLE(
    id uuid,
    campo text,
    valor_anterior jsonb,
    valor_novo jsonb,
    alterado_em timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
    SELECT id, campo, valor_anterior, valor_novo, alterado_em
    FROM public.campanha_perfil_historico
    WHERE campanha_id = p_campanha_id
    ORDER BY alterado_em DESC;
$$;

GRANT EXECUTE ON FUNCTION public.fn_radar2_perfil_campanha(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_salvar_perfil_campanha(uuid, text, text, jsonb, text, text, text, integer, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_historico_perfil_campanha(uuid) TO anon, authenticated;
GRANT SELECT ON public.campanha_perfis, public.campanha_perfil_historico TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
