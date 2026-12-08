-- Ejecutar en Supabase antes de editar de nuevo perri_cofres o
-- perri_cofres_minijuego en shop_inventories.
-- Una subida directa del contador representa una entrega nueva con 30 dias de vigencia.
-- Las entregas del backend ya insertan sus filas antes de actualizar el contador.
BEGIN;

CREATE OR REPLACE FUNCTION public.shop_track_inventory_chest_grant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  chest_field text;
  v_chest_type text;
  previous_quantity integer;
  current_quantity integer;
  delta integer;
  already_tracked integer;
  issue_count integer;
BEGIN
  FOR chest_field, v_chest_type IN
    SELECT * FROM (VALUES
      ('perri_cofres', 'perriCofres'),
      ('perri_cofres_minijuego', 'perriCofresMinijuego')
    ) AS kinds(field_name, type_name)
  LOOP
    IF TG_OP = 'INSERT' THEN
      previous_quantity := 0;
    ELSE
      previous_quantity := CASE chest_field
        WHEN 'perri_cofres' THEN COALESCE(OLD.perri_cofres, 0)
        ELSE COALESCE(OLD.perri_cofres_minijuego, 0)
      END;
    END IF;
    current_quantity := CASE chest_field
      WHEN 'perri_cofres' THEN COALESCE(NEW.perri_cofres, 0)
      ELSE COALESCE(NEW.perri_cofres_minijuego, 0)
    END;
    delta := current_quantity - previous_quantity;
    IF delta <= 0 THEN CONTINUE; END IF;

    SELECT count(*)::integer INTO already_tracked
    FROM public.shop_inventory_chests
    WHERE nick = NEW.nick AND chest_type = v_chest_type
      AND status = 'available' AND expires_at > now();
    issue_count := LEAST(delta, GREATEST(0, current_quantity - already_tracked));
    IF issue_count > 0 THEN
      INSERT INTO public.shop_inventory_chests
        (chest_id, nick, chest_type, status, obtained_at, expires_at, updated_at)
      SELECT gen_random_uuid(), NEW.nick, v_chest_type, 'available', now(), now() + interval '30 days', now()
      FROM generate_series(1, issue_count);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shop_track_inventory_chest_grant ON public.shop_inventories;
CREATE TRIGGER trg_shop_track_inventory_chest_grant
AFTER INSERT OR UPDATE OF perri_cofres, perri_cofres_minijuego
ON public.shop_inventories
FOR EACH ROW EXECUTE FUNCTION public.shop_track_inventory_chest_grant();

-- Retirar los cofres que ya vencieron y seguían como disponibles.
-- Se descuentan solo las filas que cambian de estado en esta operación.
WITH expired AS (
  UPDATE public.shop_inventory_chests
  SET status='expired', updated_at=now()
  WHERE status='available' AND expires_at<=now()
  RETURNING nick,chest_type
), totals AS (
  SELECT nick,
    count(*) FILTER (WHERE chest_type='perriCofres')::integer AS normal,
    count(*) FILTER (WHERE chest_type='perriCofresMinijuego')::integer AS minigame
  FROM expired GROUP BY nick
)
UPDATE public.shop_inventories i
SET perri_cofres=greatest(0,i.perri_cofres-t.normal),
    perri_cofres_minijuego=greatest(0,i.perri_cofres_minijuego-t.minigame),
    updated_at=now()
FROM totals t WHERE i.nick=t.nick;

COMMIT;
