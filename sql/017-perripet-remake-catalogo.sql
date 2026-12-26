-- Ampliación del catálogo. No cambia cantidades, partidas ni saldos.
begin;
alter table public.shop_inventories add column if not exists revivir_pet integer not null default 0;
insert into public.shop_perripet_item_catalog
  (item_id,name,category,source_game,target_game,tradable,sort_order)
values
  ('loot-gel-musgoso', 'Gel musgoso', 'combat_material','perripet','perripet',true,70),
  ('loot-caparazon-cobrizo', 'Caparazón cobrizo', 'combat_material','perripet','perripet',true,71),
  ('loot-membrana-brezal', 'Membrana del brezal', 'combat_material','perripet','perripet',true,72),
  ('loot-raiz-chillona', 'Raíz chillona', 'combat_material','perripet','perripet',true,73),
  ('loot-gota-cieno', 'Gota de cieno', 'combat_material','perripet','perripet',true,74),
  ('loot-aguijon-zarzas', 'Aguijón de zarzas', 'combat_material','perripet','perripet',true,75),
  ('loot-paja-embrujada', 'Paja embrujada', 'combat_material','perripet','perripet',true,76),
  ('loot-hilo-umbral', 'Hilo del umbral', 'combat_material','perripet','perripet',true,77),
  ('loot-nucleo-piedra', 'Núcleo de piedra', 'combat_material','perripet','perripet',true,78),
  ('loot-velo-espectral', 'Velo espectral', 'combat_material','perripet','perripet',true,79),
  ('loot-escama-hidra', 'Escama de hidra', 'combat_material','perripet','perripet',true,80)
on conflict (item_id) do nothing;
commit;
