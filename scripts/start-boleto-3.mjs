// Despliegue autorizado de Boleto 3. Solo este corte, una vez y en la misma BD.
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {databasePoolOptions} from '../backend/database-config.mjs';
import {connectionDiagnostics} from '../backend/connection-diagnostics.mjs';
let pool;
try {
  const sources=connectionDiagnostics({supabaseUrl:process.env.SUPABASE_URL,databaseUrl:process.env.DATABASE_URL,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY});
  if(sources.projectMatch!=='same'||sources.keyProjectMatch==='different') throw Error('project_mismatch');
  pool=new pg.Pool(databasePoolOptions(process.env,{max:1}));
  const c=await pool.connect();
  try {
    const exists=(await c.query("SELECT to_regclass('public.pw2_ticket_v3_cutover') IS NOT NULL AS installed")).rows[0].installed;
    const done=exists&&(await c.query('SELECT 1 FROM public.pw2_ticket_v3_cutover WHERE singleton')).rowCount>0;
    if(!done) {
      await c.query(await readFile(new URL('../sql/018-boleto-3.sql',import.meta.url),'utf8'));
      console.log('Corte Boleto 3 aplicado');
    } else console.log('Corte Boleto 3 ya aplicado');
    const status=(await c.query('SELECT public.pw2_economy_status() AS status')).rows[0].status;
    if(status.version!==3) throw Error('schema_not_ready');
  } finally {c.release()}
} catch {
  // Nunca registrar URLs, credenciales, saldos ni detalles de cuentas.
  console.error('No se pudo aplicar o verificar el corte Boleto 3. Revisar la migración antes de publicar.');
  process.exitCode=1;
} finally {await pool?.end()}
if(!process.exitCode) await import('../backend/server.mjs');