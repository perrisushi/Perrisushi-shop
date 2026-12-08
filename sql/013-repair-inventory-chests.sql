-- Ejecutar despues de 012. Reparacion solicitada para estas tres cuentas:
-- conservar cofres con fila vigente y entregar dos nuevos de cada tipo.
-- El contador anterior de estas cuentas puede incluir cofres ya caducados
-- o entregas manuales sin fecha; se reemplaza por las filas vigentes mas dos.
BEGIN;

DO $$
DECLARE
  target_nick text;
  found_count integer;
  normal_count integer;
  mini_count integer;
BEGIN
  SELECT count(*) INTO found_count
  FROM public.shop_inventories
  WHERE lower(nick) IN ('tommy', 'patoyaki', 'perrisushi');
  IF found_count <> 3 THEN
    RAISE EXCEPTION 'No se encontraron las tres cuentas; no se ha modificado ningun cofre';
  END IF;

  FOR target_nick IN
    SELECT nick FROM public.shop_inventories
    WHERE lower(nick) IN ('tommy', 'patoyaki', 'perrisushi')
    ORDER BY nick FOR UPDATE
  LOOP
    UPDATE public.shop_inventory_chests
    SET status='expired', updated_at=now()
    WHERE nick=target_nick AND status='available' AND expires_at<=now();

    INSERT INTO public.shop_inventory_chests
      (chest_id,nick,chest_type,status,obtained_at,expires_at,updated_at)
    SELECT gen_random_uuid(),target_nick,kind.chest_type,'available',now(),now()+interval '30 days',now()
    FROM (VALUES ('perriCofres'),('perriCofresMinijuego')) AS kind(chest_type)
    CROSS JOIN generate_series(1,2);

    SELECT count(*) FILTER (WHERE chest_type='perriCofres')::integer,
           count(*) FILTER (WHERE chest_type='perriCofresMinijuego')::integer
    INTO normal_count, mini_count
    FROM public.shop_inventory_chests
    WHERE nick=target_nick AND status='available' AND expires_at>now();

    UPDATE public.shop_inventories
    SET perri_cofres=normal_count,
        perri_cofres_minijuego=mini_count,
        updated_at=now()
    WHERE nick=target_nick;
  END LOOP;
END;
$$;

COMMIT;
