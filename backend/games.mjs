import {gameScopeFromAction} from './service-scopes.mjs';
import {createHash} from 'node:crypto';
import {sessionKey} from './security.mjs';
import {BackendError} from './repository.mjs';
import transport from './game-transport.cjs';
import {gameNames,inspectGameStorage,gameFailure} from './game-readiness.mjs';
import {timed,measuredClient} from './metrics.mjs';
const actions={publicShopOpenInventoryChest:["chestType","chestOpenId"],publicShopOpenRewardContainer:["itemKey","openId"],publicShopGetNotifications:[],publicShopRefresh:[],publicShopGetProfile:[],publicShopListUsers:[],publicShopPerriPetState:["saveEdition"],publicShopPerriPetSave:['snapshot'],publicShopPerriPetRemake:['petAction'],publicShopConsumeSpecialItem:['itemKey'],publicShopRpgState:[],publicShopRpgRemake:['rpgAction'],publicShopRpgPurchase:['itemId','quantity'],publicShopRpgEquipArmor:['slot','itemId'],publicShopRpgSetLoadout:['itemId','enabled'],publicShopRpgConsume:['itemId'],publicShopRpgSaveCombat:['combat'],publicShopRpgClearCombat:[],publicShopUpgradeEquipment:['gearType','usePerricita'],publicShopGetDuelTarget:[],publicShopExpireDuelTarget:['targetToken'],publicShopPerformAttack:['targetToken'],publicShopGetPerriCasillas:[],publicShopResetPerriCasillas:[],publicShopOpenPerriCasilla:['openId','operationId','cellIndex']};
// No copiar estados completos por cada consulta/autoguardado. Pet ya valida
// serverRevision dentro de esta misma transacción: repetir una revisión no gasta dos veces.
const revisionOrRead=new Set(['publicShopGetNotifications','publicShopRefresh','publicShopGetProfile','publicShopListUsers','publicShopPerriPetState','publicShopPerriPetSave','publicShopRpgState','publicShopGetDuelTarget','publicShopExpireDuelTarget','publicShopGetPerriCasillas']);
export function createGames({pool,legacy,enabled=false,sourceCompatible=true,moderation,onError=()=>{},onDiagnostic=()=>{}}={}){
 const emptyGames=()=>Object.fromEntries(gameNames.map(name=>[name,false]));
 const emit=(reason,extra={})=>{try{onDiagnostic({event:'games_runtime',reason,...extra})}catch{}};
 let cachedSchema,pendingSchema;
 const schema=client=>pendingSchema??=(async()=>{if(cachedSchema&&cachedSchema.until>Date.now())return cachedSchema.value;const value=await inspectGameStorage(client);cachedSchema={until:Date.now()+30000,value};return value})().finally(()=>{pendingSchema=null});
 const validUser=user=>typeof user?.nick==='string'&&user.nick.length>0&&typeof user.token==='string'&&/^[\w-]{43}$/.test(user.token);
 const sharedSession=async(client,user)=>{
  if(!validUser(user))return null;
  await moderation?.enforceWithClient(client,user.nick);
  const rows=(await client.query("SELECT row_to_json(s) AS session,row_to_json(a) AS access FROM public.shop_sessions s JOIN public.shop_access a ON a.nick=s.nick JOIN public.shop_players p ON p.nick=s.nick WHERE s.token=$1 AND s.nick=$2 AND s.expires_at>now() AND a.active IS DISTINCT FROM FALSE AND p.active IS DISTINCT FROM FALSE",[sessionKey(user.token),user.nick])).rows;
  return rows.length===1?rows[0]:null;
 };
 // Los contadores originales no se sustituyen por la ausencia de historial auxiliar.
 const chestStorage=async(client,nick)=>{
  if((await client.query("SELECT row_security_active('public.shop_inventory_chests'::regclass) AS filtered")).rows[0]?.filtered)throw new BackendError(503,'operation_disabled');
  const rows=(await client.query("SELECT chest_type,count(*)::int total,count(*) FILTER (WHERE status='available' AND expires_at>=clock_timestamp())::int quantity,count(*) FILTER (WHERE status<>'opened' AND NOT (status='available' AND expires_at>=clock_timestamp()))::int unavailable FROM public.shop_inventory_chests WHERE nick=$1 GROUP BY chest_type",[nick])).rows;
  const counts=Object.fromEntries(rows.filter(r=>r.quantity>0).map(r=>[r.chest_type,r.quantity]));
  return {counts,unavailable:Object.fromEntries(rows.map(r=>[r.chest_type,r.unavailable]))};
 };
 const runtime={configured:Boolean(enabled&&pool&&legacy&&sourceCompatible),async inventoryChests(user){
  if(!runtime.configured)throw new BackendError(503,'games_not_configured');
  let client;
  try{
   client=measuredClient(await timed('poolMs',()=>pool.connect()));
   await client.query('BEGIN');
   if(!await sharedSession(client,user))throw new BackendError(401,'session_expired');
   const inventory=(await client.query('SELECT perri_cofres,perri_cofres_minijuego FROM public.shop_inventories WHERE nick=$1 FOR UPDATE',[user.nick])).rows[0];
   if(!inventory)throw new BackendError(409,'inventory_missing');
   if((await client.query("SELECT row_security_active('public.shop_inventory_chests'::regclass) AS filtered")).rows[0]?.filtered)throw new BackendError(503,'operation_disabled');
   const expired=(await client.query("UPDATE public.shop_inventory_chests SET status='expired',updated_at=now() WHERE nick=$1 AND status='available' AND expires_at<=now() RETURNING chest_type",[user.nick])).rows;
   const expiredCounts=Object.create(null);for(const row of expired)expiredCounts[row.chest_type]=(expiredCounts[row.chest_type]??0)+1;
   if(expired.length)await client.query('UPDATE public.shop_inventories SET perri_cofres=greatest(0,perri_cofres-$2),perri_cofres_minijuego=greatest(0,perri_cofres_minijuego-$3),updated_at=now() WHERE nick=$1',[user.nick,expiredCounts.perriCofres??0,expiredCounts.perriCofresMinijuego??0]);
   const rows=(await client.query("SELECT chest_type,count(*)::int quantity,min(expires_at) AS next_expiry FROM public.shop_inventory_chests WHERE nick=$1 AND status='available' AND expires_at>now() GROUP BY chest_type",[user.nick])).rows;
   const current={perriCofres:Math.max(0,Number(inventory.perri_cofres)-(expiredCounts.perriCofres??0)),perriCofresMinijuego:Math.max(0,Number(inventory.perri_cofres_minijuego)-(expiredCounts.perriCofresMinijuego??0))};
   const nextExpiry={};for(const row of rows){if(row.next_expiry)nextExpiry[row.chest_type]=row.next_expiry}
   await client.query('COMMIT');return {counts:current,nextExpiry};
  }catch(error){try{await client?.query('ROLLBACK')}catch{}if(error instanceof BackendError)throw error;emit('inventory_chests_failed',{failure:gameFailure(error)});throw new BackendError(503,'games_unavailable')}finally{client?.release()}
 },async containerState(user,{counts=true}={}){
  if(!runtime.configured||typeof legacy?.handleShopAction!=='function'){const reason=!enabled?'games_disabled':!pool?'database_not_configured':!sourceCompatible?'database_project_mismatch':'original_backend_missing';emit('container_unavailable',{reason});return {available:false,reason}}let client;
  try{
   client=measuredClient(await timed('poolMs',()=>pool.connect()));if(!await sharedSession(client,user)){emit('container_unavailable',{reason:'session_not_shared'});return {available:false,reason:'session_not_shared'}}
   const catalog=await client.query('SELECT logo_id FROM public.shop_logo_catalog WHERE enabled=true LIMIT 1');if(!catalog.rows.length){emit('container_unavailable',{reason:'catalog_unavailable'});return {available:false,reason:'catalog_unavailable'}}
   if(!counts){
    const guard=(await client.query("SELECT row_security_active('public.shop_inventory_chests'::regclass) AS filtered,has_table_privilege('public.shop_inventory_chests','SELECT') AS allowed")).rows[0];
    if(guard?.filtered||guard?.allowed!==true)throw new BackendError(503,'operation_disabled');
    return {available:true,reason:'ready'};
   }
   const storage=await chestStorage(client,user.nick);
   return {available:true,counts:storage.counts,reason:'ready'};
  }catch(error){emit('container_read_failed',{failure:gameFailure(error)});return {available:false,reason:error.code==='42501'||error instanceof BackendError&&error.code==='operation_disabled'?'storage_permissions':error.code==='42P01'?'storage_schema_missing':['28P01','28000'].includes(error.code)?'database_credentials':'database_unavailable'}}finally{client?.release()}
 },async containerReceipt(user,{idempotencyKey,itemId}={}){
  const specs={perri_cofres:['publicShopOpenInventoryChest','chestType','perriCofres'],perri_cofres_minijuego:['publicShopOpenInventoryChest','chestType','perriCofresMinijuego'],bolsa_gemas:['publicShopOpenRewardContainer','itemKey','bolsaGemas'],bolsa_chatarra:['publicShopOpenRewardContainer','itemKey','bolsaChatarra'],bolsa_especial:['publicShopOpenRewardContainer','itemKey','bolsaEspecial'],cajita_armas:['publicShopOpenRewardContainer','itemKey','cajitaArmas']};
  if(!Object.hasOwn(specs,itemId??'')||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(idempotencyKey??''))throw new BackendError(400,'invalid_request');
  if(!runtime.configured)throw new BackendError(503,'games_not_configured');let client;
  try{
   client=measuredClient(await timed('poolMs',()=>pool.connect()));await client.query('BEGIN');await client.query("SELECT set_config('lock_timeout','5s',true),set_config('statement_timeout','10s',true)");
   await client.query("SELECT pg_advisory_xact_lock(hashtextextended('pw2:shared-games-economy',0))");
   if(!await sharedSession(client,user))throw new BackendError(401,'session_expired');
   const record=(await client.query('SELECT action,response FROM public.shop_operations WHERE operation_id=$1 AND nick=$2',['pw2:game:'+idempotencyKey.toLowerCase(),user.nick])).rows[0];
   if(!record){await client.query('COMMIT');return {status:'not_found'}}
   const [action,field,value]=specs[itemId],result=record.response?.result;
   if(record.action!==action||result?.[field]!==value)throw new BackendError(409,'operation_conflict');
   await client.query('COMMIT');return {status:'complete',rewards:result.rewardBundle?.rewards??(result.reward?[result.reward]:[])};
  }catch(error){try{await client?.query('ROLLBACK')}catch{}if(error instanceof BackendError)throw error;emit('container_receipt_failed',{failure:gameFailure(error)});throw new BackendError(503,'games_unavailable')}finally{client?.release()}
 },async availability(user){
  const reject=reason=>{emit(reason);return {available:false,games:emptyGames(),reason}};
  if(!enabled)return reject('games_disabled');
  if(!pool)return reject('database_not_configured');
  if(!sourceCompatible)return reject('database_project_mismatch');
  if(typeof legacy?.handleShopAction!=='function')return reject('original_backend_missing');
  let client;
  try{
   client=measuredClient(await timed('poolMs',()=>pool.connect()));if(!await sharedSession(client,user))return reject('session_not_shared');
   const checked=await schema(client),available=Object.values(checked.games).some(Boolean);
   if(!Object.values(checked.games).every(Boolean))emit('schema_incomplete',checked);
   const games={...checked.games};if(moderation?.enabled)for(const name of gameNames){try{await moderation.serviceWithClient(client,name)}catch(e){if(e.code!=='service_maintenance')throw e;games[name]=false}}
   const ready=Object.values(games).some(Boolean);return {available:ready,games,reason:ready?'ready':'service_maintenance'};
  }catch(error){emit('database_unavailable',{failure:gameFailure(error)});return {available:false,games:emptyGames(),reason:'database_unavailable'}}finally{client?.release()}
 },async availableFor(user){
  return (await runtime.availability(user)).available;
 },async execute(user,body){
  if(!Object.hasOwn(actions,body.action??''))throw new BackendError(403,'operation_disabled');
  if(!enabled||!pool||!legacy||!sourceCompatible)throw new BackendError(503,'games_not_configured');
  const allowed=['action','idempotencyKey','sessionToken',...actions[body.action]];
  if(Object.keys(body).some(k=>!allowed.includes(k))||typeof body.idempotencyKey!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(body.idempotencyKey))throw new BackendError(400,'invalid_request');
  if(body.action==='publicShopPerriPetState' && body.saveEdition!==undefined && body.saveEdition!==2)throw new BackendError(400,'invalid_request');
  if(['publicShopPerformAttack','publicShopExpireDuelTarget'].includes(body.action)&&!legacy.validateDuelTarget?.(body.targetToken,user.nick))throw new BackendError(403,'forbidden');
  if(body.action==='publicShopOpenInventoryChest'&&!['perriCofres','perriCofresMinijuego'].includes(body.chestType))throw new BackendError(400,'invalid_request');
  if(body.action==='publicShopOpenRewardContainer'&&!['bolsaGemas','bolsaChatarra','bolsaEspecial','cajitaArmas'].includes(body.itemKey))throw new BackendError(400,'invalid_request');
  const operationId=body.idempotencyKey.toLowerCase(),recordOperation=!revisionOrRead.has(body.action);
  const payload=Object.fromEntries(actions[body.action].filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]]));
  const fingerprint=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  let client,phase='connect';
  try{
   client=measuredClient(await timed('poolMs',()=>pool.connect()));
   phase='transaction';
   await client.query('BEGIN');await client.query("SELECT set_config('lock_timeout','5s',true),set_config('statement_timeout','10s',true)");
   await timed('lockMs',()=>client.query("SELECT pg_advisory_xact_lock(hashtextextended('pw2:shared-games-economy',0))"));
   // Revalidar también antes de devolver un recibo ya registrado, nunca solo al abrir.
   const service=gameScopeFromAction(body.action);
   if(service)await moderation?.serviceWithClient(client,service);
   const verified=await sharedSession(client,user);if(!verified)throw new BackendError(401,'session_expired');
   const op='pw2:game:'+operationId;
   const existing=recordOperation?(await client.query('SELECT nick,action,response FROM public.shop_operations WHERE operation_id=$1',[op])).rows[0]:null;
   if(existing){if(existing.nick!==user.nick||existing.action!==body.action||existing.response.fingerprint!==fingerprint)throw new BackendError(409,'operation_conflict');await client.query('COMMIT');return existing.response.result}
   // No crear cuentas ni inventarios al abrir un juego.
   const openingContainer=['publicShopOpenInventoryChest','publicShopOpenRewardContainer'].includes(body.action);
   const inventory=(await client.query(openingContainer?'SELECT nick,perri_cofres,perri_cofres_minijuego FROM public.shop_inventories WHERE nick=$1 FOR UPDATE':'SELECT nick FROM public.shop_inventories WHERE nick=$1 FOR UPDATE',[user.nick])).rows[0];
   if(!inventory)throw new BackendError(409,'inventory_missing');
   if(openingContainer&&!(await client.query('SELECT logo_id FROM public.shop_logo_catalog WHERE enabled=true LIMIT 1')).rows.length)throw new BackendError(503,'operation_disabled');
   let trackedChest=null;
   if(body.action==='publicShopOpenInventoryChest'){
    const storage=await chestStorage(client,user.nick),field=body.chestType==='perriCofres'?'perri_cofres':'perri_cofres_minijuego',quantity=Number(inventory[field]);
    if(!Number.isSafeInteger(quantity)||quantity<=0)throw new BackendError(409,'item_not_owned');
    trackedChest=(await client.query("SELECT chest_id FROM public.shop_inventory_chests WHERE nick=$1 AND chest_type=$2 AND status='available' AND expires_at>=clock_timestamp() ORDER BY expires_at,obtained_at,chest_id LIMIT 1 FOR UPDATE",[user.nick,body.chestType])).rows[0];
    // Un historial parcial no invalida las unidades originales no representadas.
    // Nunca reabrir unidades que sí constan como caducadas/revocadas.
    if(!trackedChest&&(storage.unavailable[body.chestType]??0)>=quantity)throw new BackendError(409,'chest_unavailable');
    // Keep ownership and selection stable while the chest reads and adds a logo.
    await client.query('SELECT nick FROM public.shop_profiles WHERE nick=$1 FOR UPDATE',[user.nick]);
   }
   const scoped={...payload};for(const field of ['openId','operationId','chestOpenId'])if(Object.hasOwn(scoped,field))scoped[field]='pw2:inner:'+user.nick+':'+operationId;
   phase='legacy_action';
   const raw=await transport.withClient(client,()=>legacy.handleShopAction({...scoped,action:body.action,sessionToken:sessionKey(user.token)}),{shop_sessions:verified.session,shop_access:verified.access,preserveCatalog:openingContainer,counterOnlyChests:openingContainer});
   phase='post_action';
   const gear=new Set(['espada','espadaLv2','espadaLv3','espadaLegendaria','escudo','escudoMadera','escudoMetal','escudoLegendario','cuchillo','collar','cascoSushi','guantesSushi','pecheraSushi','pantalonesSushi','botasSushi','pinzaReal']);
   const result=JSON.parse(JSON.stringify(raw,(key,value)=>['sessionToken','code_hash','password_hash','token'].includes(key)?undefined:key==='defenderInventory'&&value?Object.fromEntries(Object.entries(value).filter(([field])=>gear.has(field))):value));
   if(!result?.ok){await client.query('ROLLBACK');return result??{ok:false,error:'game_failed'}}
   if(body.action==='publicShopOpenInventoryChest'&&(await client.query("SELECT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='pw2_perruleta_rounds') AS installed")).rows[0]?.installed){
    const chance=body.chestType==='perriCofres'?0.05:0.025;
    const round=(await client.query("SELECT id FROM public.pw2_perruleta_rounds WHERE game='v4' AND status='active' LIMIT 1")).rows[0];
    if(round){
     // Una cuenta antigua puede tener inventario sin fila en el sorteo.
     // Registrar su estado antes del posible premio; nunca bloquear el cofre.
     await client.query('INSERT INTO public.pw2_perruleta_users(nick) SELECT nick FROM public.shop_players WHERE nick=$1 ON CONFLICT(nick) DO NOTHING',[user.nick]);
     const owner=(await client.query('SELECT id FROM public.pw2_perruleta_users WHERE nick=$1',[user.nick])).rows[0];
     if(!owner)throw new BackendError(503,'games_unavailable');
     await client.query('INSERT INTO public.pw2_perruleta_progress(round_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[round.id,owner.id]);
     const progress=(await client.query('SELECT fragments_obtained FROM public.pw2_perruleta_progress WHERE round_id=$1 AND user_id=$2 FOR UPDATE',[round.id,owner.id])).rows[0];
     const fragments=(await client.query('SELECT mini_sorteo FROM public.shop_inventories WHERE nick=$1 FOR UPDATE',[user.nick])).rows[0];
     if(progress&&Number(progress.fragments_obtained)<3&&fragments&&Number(fragments.mini_sorteo)<3&&Math.random()<chance){
      await client.query('UPDATE public.pw2_perruleta_progress SET fragments_obtained=fragments_obtained+1,updated_at=now() WHERE round_id=$1 AND user_id=$2',[round.id,owner.id]);
      await client.query('UPDATE public.shop_inventories SET mini_sorteo=mini_sorteo+1,updated_at=now() WHERE nick=$1',[user.nick]);
      const reward={kind:'miniSorteo',label:'1 Fragmento de Perriboleto',quantity:1,inventoryDelta:{miniSorteo:1}};
      result.rewardBundle.rewards.push(reward);
      result.rewardBundle.bonusReward=reward;
      result.inventory.miniSorteo=Number(fragments.mini_sorteo)+1;
     }
    }
   }
   if(trackedChest){const consumed=await client.query("UPDATE public.shop_inventory_chests SET status='opened',opened_at=now(),updated_at=now() WHERE chest_id=$1 AND nick=$2 AND status='available' RETURNING chest_id",[trackedChest.chest_id,user.nick]);if(consumed.rows.length!==1)throw new BackendError(409,'operation_conflict')}
   if(recordOperation)await client.query('INSERT INTO public.shop_operations(operation_id,nick,action,response,created_at) VALUES($1,$2,$3,$4,now())',[op,user.nick,body.action,JSON.stringify({fingerprint,result})]);
   phase='commit';await client.query('COMMIT');return result;
  }catch(error){try{await client?.query('ROLLBACK')}catch{}try{onError(error)}catch{}emit('game_action_failed',{action:body.action,phase,failure:error instanceof BackendError?error.code:gameFailure(error)});if(error instanceof BackendError)throw error;throw new BackendError(503,'games_unavailable')}
  finally{client?.release()}
 }};
 return runtime;
}
