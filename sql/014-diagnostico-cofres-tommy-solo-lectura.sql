-- Solo lectura. No abre cofres ni modifica premios.
WITH target AS (
  SELECT i.nick, i.perri_cofres, i.perri_cofres_minijuego,
         i.pc, i.mini_sorteo, i.updated_at,
         p.nick IS NOT NULL AS tiene_perfil,
         pu.nick IS NOT NULL AS tiene_perfil_publico,
         u.id AS perruleta_user_id
  FROM public.shop_inventories i
  LEFT JOIN public.shop_profiles p ON p.nick=i.nick
  LEFT JOIN public.shop_public_users pu ON pu.nick=i.nick
  LEFT JOIN public.pw2_perruleta_users u ON u.nick=i.nick
  WHERE lower(i.nick)='tommy'
), chest_counts AS (
  SELECT c.nick,c.chest_type,
         count(*) FILTER (WHERE c.status='available' AND c.expires_at>now()) AS vigentes,
         count(*) FILTER (WHERE c.status='available' AND c.expires_at<=now()) AS vencidos_sin_retirar,
         count(*) FILTER (WHERE c.status='expired') AS caducados,
         count(*) FILTER (WHERE c.status='opened') AS abiertos,
         min(c.expires_at) FILTER (WHERE c.status='available' AND c.expires_at>now()) AS proxima_caducidad
  FROM public.shop_inventory_chests c
  JOIN target t ON t.nick=c.nick
  GROUP BY c.nick,c.chest_type
)
SELECT t.nick,t.perri_cofres,t.perri_cofres_minijuego,t.pc,t.mini_sorteo,
       t.tiene_perfil,t.tiene_perfil_publico,
       t.perruleta_user_id IS NOT NULL AS tiene_usuario_perruleta,
       (SELECT count(*) FROM public.pw2_perruleta_progress p WHERE p.user_id=t.perruleta_user_id) AS rondas_con_progreso,
       COALESCE((SELECT jsonb_agg(jsonb_build_object(
         'tipo',c.chest_type,'vigentes',c.vigentes,
         'vencidos_sin_retirar',c.vencidos_sin_retirar,
         'caducados',c.caducados,'abiertos',c.abiertos,
         'proxima_caducidad',c.proxima_caducidad) ORDER BY c.chest_type)
         FROM chest_counts c WHERE c.nick=t.nick),'[]'::jsonb) AS cofres
FROM target t;
