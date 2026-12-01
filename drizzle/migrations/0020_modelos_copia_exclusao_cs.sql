-- 1) Cópia de modelo (para o mesmo ou outro produto), sempre como rascunho.
-- 2) Equipe "Customer Success".
-- 3) Exclusão de modelo em qualquer status, desde que nenhum onboarding use a versão
--    (os onboardings dependem do calendário/limiar de risco do modelo de origem).

INSERT INTO public.papeis (nome, cor) VALUES ('Customer Success', '#0D9488')
ON CONFLICT (nome) DO NOTHING;

CREATE OR REPLACE FUNCTION public.modelos_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT count(*) INTO n FROM public.onboardings WHERE modelo_id = OLD.id;
    IF n > 0 THEN
      RAISE EXCEPTION 'Este modelo é usado por % onboarding(s) e não pode ser excluído: arquive-o', n;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status <> 'rascunho' THEN
    IF NOT (OLD.status = 'publicado' AND NEW.status = 'arquivado')
       OR (to_jsonb(NEW) - 'status' - 'updated_at') <> (to_jsonb(OLD) - 'status' - 'updated_at') THEN
      RAISE EXCEPTION 'Modelo publicado não pode ser editado: crie uma nova versão';
    END IF;
  END IF;
  IF NEW.produto_id IS DISTINCT FROM OLD.produto_id OR NEW.versao IS DISTINCT FROM OLD.versao THEN
    RAISE EXCEPTION 'Produto e versão do modelo não podem ser alterados';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;

-- Filhos de modelo publicado são imutáveis; na exclusão do modelo a cascata (depth > 1) já passa.

CREATE OR REPLACE FUNCTION public.copiar_modelo(_modelo_id uuid, _produto_id uuid, _nome text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  m public.modelos%ROWTYPE;
  novo uuid;
  f record; e record;
  nova_fase uuid; nova_etapa uuid;
  mapa jsonb := '{}'::jsonb;
BEGIN
  SELECT * INTO m FROM public.modelos WHERE id = _modelo_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Modelo não encontrado'; END IF;
  IF NOT public.gere_produto(_produto_id) THEN RAISE EXCEPTION 'Sem permissão para o produto de destino'; END IF;
  IF EXISTS (SELECT 1 FROM public.modelos WHERE produto_id = _produto_id AND status = 'rascunho') THEN
    RAISE EXCEPTION 'O produto de destino já tem um rascunho: edite-o ou exclua antes de criar outro';
  END IF;
  INSERT INTO public.modelos (produto_id, nome, versao, calendario, limiar_risco_pct, created_by)
  VALUES (_produto_id, COALESCE(NULLIF(btrim(_nome), ''), m.nome || ' (cópia)'),
          COALESCE((SELECT max(versao) FROM public.modelos WHERE produto_id = _produto_id), 0) + 1,
          m.calendario, m.limiar_risco_pct, auth.uid())
  RETURNING id INTO novo;
  FOR f IN SELECT * FROM public.modelo_fases WHERE modelo_id = m.id ORDER BY ordem LOOP
    INSERT INTO public.modelo_fases (modelo_id, nome, cor, ordem) VALUES (novo, f.nome, f.cor, f.ordem) RETURNING id INTO nova_fase;
    mapa := mapa || jsonb_build_object(f.id::text, nova_fase);
  END LOOP;
  FOR e IN SELECT * FROM public.modelo_etapas WHERE modelo_id = m.id ORDER BY ordem LOOP
    INSERT INTO public.modelo_etapas (modelo_id, fase_id, nome, descricao, ordem, papel_id, sla_dias, principal,
                                      obrigatoria, pausa_sla_aguardando_cliente, exige_checklist)
    VALUES (novo, (mapa ->> e.fase_id::text)::uuid, e.nome, e.descricao, e.ordem, e.papel_id, e.sla_dias, e.principal,
            e.obrigatoria, e.pausa_sla_aguardando_cliente, e.exige_checklist)
    RETURNING id INTO nova_etapa;
    INSERT INTO public.modelo_checklist (etapa_id, texto, obrigatorio, ordem)
    SELECT nova_etapa, texto, obrigatorio, ordem FROM public.modelo_checklist WHERE etapa_id = e.id;
  END LOOP;
  RETURN novo;
END; $$;
GRANT EXECUTE ON FUNCTION public.copiar_modelo(uuid, uuid, text) TO authenticated;
