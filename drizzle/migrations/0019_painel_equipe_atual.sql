-- Painel: equipe responsável (papel) da etapa atual no resumo de onboardings.
-- Colunas novas no fim da view, então CREATE OR REPLACE preserva as existentes.
CREATE OR REPLACE VIEW public.onboardings_resumo WITH (security_invoker = true) AS
SELECT o.*, c.clinic_name AS cliente_nome, c.carteira AS cliente_carteira, c.origem AS cliente_origem, p.nome AS produto_nome, p.cor AS produto_cor,
  m.calendario, m.limiar_risco_pct,
  atual.id AS etapa_atual_id, atual.nome AS etapa_atual_nome, atual.fase_nome AS etapa_atual_fase,
  atual.prazo_em AS etapa_atual_prazo, atual.responsavel_id AS etapa_atual_responsavel_id,
  atual.situacao AS etapa_atual_situacao,
  prog.total AS etapas_total, prog.feitas AS etapas_feitas,
  CASE
    WHEN o.status = 'concluido' THEN 'concluido'
    WHEN o.status IN ('pausado','cancelado') THEN o.status
    WHEN prog.bloqueadas > 0 THEN 'bloqueado'
    WHEN prog.atrasadas > 0 THEN 'atrasado'
    WHEN prog.aguardando > 0 THEN 'aguardando_cliente'
    WHEN prog.risco > 0 THEN 'em_risco'
    ELSE 'no_prazo'
  END AS situacao,
  atual.papel_id AS etapa_atual_papel_id, pa.nome AS etapa_atual_papel_nome, pa.cor AS etapa_atual_papel_cor
FROM public.onboardings o
JOIN public.clients c ON c.id = o.cliente_id
JOIN public.produtos p ON p.id = o.produto_id
LEFT JOIN public.modelos m ON m.id = o.modelo_id
LEFT JOIN LATERAL (
  SELECT s.* FROM public.onboarding_etapas_situacao s
  WHERE s.onboarding_id = o.id AND s.status NOT IN ('concluida','pulada')
  ORDER BY (s.status = 'pendente'), s.ordem LIMIT 1) atual ON true
LEFT JOIN public.papeis pa ON pa.id = atual.papel_id
LEFT JOIN LATERAL (
  SELECT count(*)::int AS total,
         count(*) FILTER (WHERE s.status IN ('concluida','pulada'))::int AS feitas,
         count(*) FILTER (WHERE s.situacao = 'bloqueado')::int AS bloqueadas,
         count(*) FILTER (WHERE s.situacao = 'atrasado')::int AS atrasadas,
         count(*) FILTER (WHERE s.situacao = 'aguardando_cliente')::int AS aguardando,
         count(*) FILTER (WHERE s.situacao = 'em_risco')::int AS risco
  FROM public.onboarding_etapas_situacao s WHERE s.onboarding_id = o.id) prog ON true;
