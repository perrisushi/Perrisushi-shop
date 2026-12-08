import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('los logros de ambas Perruletas se conceden desde sus registros y son permanentes',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
   CREATE TABLE public.shop_players(nick text PRIMARY KEY,active boolean NOT NULL DEFAULT true);
   CREATE TABLE public.shop_inventories(nick text PRIMARY KEY,boleto_sorteo1 integer NOT NULL DEFAULT 0,boleto_sorteo2 integer NOT NULL DEFAULT 0,mini_sorteo integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
   CREATE TABLE public.shop_operations(nick text,action text);
   CREATE TABLE public.shop_profiles(nick text PRIMARY KEY REFERENCES public.shop_players(nick),achievements jsonb NOT NULL DEFAULT '[]'::jsonb,updated_at timestamptz NOT NULL DEFAULT now());
   CREATE TABLE public.shop_public_users(nick text PRIMARY KEY REFERENCES public.shop_players(nick),achievements jsonb NOT NULL DEFAULT '[]'::jsonb,updated_at timestamptz NOT NULL DEFAULT now());
   INSERT INTO public.shop_players VALUES('pepe'),('ana');
   INSERT INTO public.shop_inventories(nick) VALUES('pepe'),('ana');
   INSERT INTO public.shop_public_users(nick) VALUES('pepe'),('ana');`);
  await db.exec(await readFile(new URL('../sql/007-perruletas.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../sql/008-perruletas-obs-seleccion.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../sql/009-perruletas-logros.sql',import.meta.url),'utf8'));
  const ids=(await db.query('SELECT id,nick FROM public.pw2_perruleta_users')).rows;
  const pepe=ids.find(x=>x.nick==='pepe').id,ana=ids.find(x=>x.nick==='ana').id;
  const classic=(await db.query("SELECT id FROM public.pw2_perruleta_rounds WHERE game='classic'")).rows[0].id;
  const v4=(await db.query("SELECT id FROM public.pw2_perruleta_rounds WHERE game='v4'")).rows[0].id;
  await db.query('INSERT INTO public.pw2_perruleta_progress(round_id,user_id,classic_gems) VALUES($1,$2,$3)',[classic,pepe,JSON.stringify({amarilla:9})]);
  let achievements=async()=>((await db.query("SELECT achievements FROM public.shop_profiles WHERE nick='pepe'")).rows[0]?.achievements??[]);
  assert.ok(!(await achievements()).includes('classic_coleccionista_amarilla'));
  await db.query('UPDATE public.pw2_perruleta_progress SET classic_gems=$1 WHERE round_id=$2 AND user_id=$3',[JSON.stringify({amarilla:10}),classic,pepe]);
  assert.ok((await achievements()).includes('classic_coleccionista_amarilla'));
  await db.query('UPDATE public.pw2_perruleta_progress SET classic_gems=$1 WHERE round_id=$2 AND user_id=$3',[JSON.stringify({amarilla:0}),classic,pepe]);
  assert.ok((await achievements()).includes('classic_coleccionista_amarilla'));
  await db.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1,status='closed' WHERE id=$2",[pepe,classic]);
  assert.ok((await achievements()).includes('classic_senor_gemas'));
  await db.query('UPDATE public.pw2_perruleta_progress SET classic_gems=$1 WHERE round_id=$2 AND user_id=$3',[JSON.stringify({amarilla:10,naranja:10,morada:10,rosa:10,azul:10}),classic,pepe]);
  assert.ok((await achievements()).includes('classic_arcoiris_gemantico'));
  await db.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1,status='closed' WHERE id=$2",[pepe,v4]);
  assert.ok((await achievements()).includes('v4_ganador_perruleta'));
  for(let n=2;n<=3;n++){
   await db.query("INSERT INTO public.pw2_perruleta_rounds(game,number,status,winner_user_id) VALUES('v4',$1,'closed',$2)",[n,pepe]);
   await db.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1 WHERE game='v4' AND number=$2",[ana,n]);
   await db.query("UPDATE public.pw2_perruleta_rounds SET winner_user_id=$1 WHERE game='v4' AND number=$2",[pepe,n]);
  }
  assert.ok((await achievements()).includes('v4_triganador'));
  assert.ok((await achievements()).includes('v4_suertudo'));
  assert.ok((await db.query("SELECT achievements FROM public.shop_public_users WHERE nick='pepe'")).rows[0].achievements.includes('v4_suertudo'));
  await db.query(`INSERT INTO public.pw2_perruleta_spins
    (id,round_id,user_id,game,start_rotation,final_rotation,prize_kind,finished_at,awarded_at)
    SELECT gen_random_uuid(),$1,$2,'v4',0,0,CASE WHEN n<=99 THEN 'coins' ELSE 'ticket' END,now(),now()
    FROM generate_series(1,499) AS n`,[v4,pepe]);
  assert.ok(!(await achievements()).includes('v4_fan_perruleta'));
  const spin=(await db.query(`INSERT INTO public.pw2_perruleta_spins
    (id,round_id,user_id,game,start_rotation,final_rotation,prize_kind,finished_at)
    VALUES(gen_random_uuid(),$1,$2,'v4',0,0,'coins',now()) RETURNING id`,[v4,pepe])).rows[0];
  await db.query('UPDATE public.pw2_perruleta_spins SET awarded_at=now() WHERE id=$1',[spin.id]);
  assert.ok((await achievements()).includes('v4_fan_perruleta'));
  assert.ok((await achievements()).includes('v4_me_gustan_arcades'));
 }finally{await db.close()}
});
