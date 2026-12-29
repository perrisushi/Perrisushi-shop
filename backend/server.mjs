import {createNews} from './news.mjs';
import {assertPerrilandConfiguration} from './perriland/configuration.mjs';
import {createPerriland} from './perriland/index.mjs';
import {createPerruletas} from './perruletas.mjs';
import {installedCosmetics,normalizedComposition} from './cosmetics.mjs';
import {createRaffleLobbyGateway} from './raffle-lobby/room-gateway.mjs';
import {equalText} from './security.mjs';
import {gameScopeFromPath} from './service-scopes.mjs';
import {createCommunity} from './community.mjs';
import {EDITABLE_RESOURCES} from './administration.mjs';
import {createModeration,installedAdminSchema} from './moderation.mjs';
import {createAdministration} from './administration.mjs';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {createGoogleAuth,createGoogleProvider} from './google-auth.mjs';
import {createLegalPages} from './legal-pages.mjs';
import {createRepository} from './repository.mjs';
import {createBackend} from './app.mjs';
import {serveSite} from './site.mjs';
import {createEconomy} from './economy.mjs';
import {createGames} from './games.mjs';
import pg from 'pg';
import legacyGames from './games-original.cjs';
import {publicOrigin,canonicalSiteRedirect} from './request-security.mjs';
import {connectionDiagnostics} from './connection-diagnostics.mjs';
import {gamesEnabled} from './game-readiness.mjs';
import {databasePoolOptions} from './database-config.mjs';
const allowSessionWrites=process.env.ALLOW_SUPABASE_SESSION_WRITES==='true';
const production=process.env.NODE_ENV==='production';
const googleTestOnly=process.env.PW2_GOOGLE_ENABLED==='true'&&process.env.PW2_GOOGLE_TEST_MODE!=='false';
const repository=createRepository({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY,allowSessionWrites});
let economy;
let gamePool;
const enableGames=gamesEnabled(process.env.PW2_GAMES_ENABLED,Boolean(process.env.DATABASE_URL));
const sources=connectionDiagnostics({supabaseUrl:process.env.SUPABASE_URL,databaseUrl:process.env.DATABASE_URL,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY});
if(process.env.DATABASE_URL){gamePool=new pg.Pool(databasePoolOptions(process.env));gamePool.on('error',()=>console.error('La conexión de juegos no está disponible'))}
const schemaInstalled=await installedAdminSchema(gamePool);
const extended=process.env.PW2_ADMIN_EXTENDED_ENABLED==='true'||schemaInstalled;
if(extended&&!schemaInstalled)throw Error('Revisar y aplicar manualmente 004-administracion-ampliada.sql antes de activar la ampliación');
let wheelSchemaReady=false;
try{wheelSchemaReady=Boolean(gamePool&&(await gamePool.query("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='pw2_perruleta_rounds' AND column_name='selected_user_id') AS ready")).rows[0]?.ready)}catch{}
// Venta autorizada: 3500 PC por boleto y un máximo de tres compras por cuenta.
// El RPC transaccional y el esquema de la perruleta deben estar verificados.
economy=createEconomy({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_SERVICE_ROLE_KEY,enabled:wheelSchemaReady,rafflePrice:3500,raffleMax:4,displayMax:3});
if(extended&&(sources.projectMatch==='different'||sources.keyProjectMatch==='different'))throw Error('Administración ampliada requiere conexiones del mismo proyecto');
const cosmeticsEnabled=await installedCosmetics(gamePool);
if(process.env.PW2_COSMETICS_ENABLED==='true'&&!cosmeticsEnabled)throw Error('Aplicar manualmente 005-perrilogos-capas.sql antes de activar Perrilogos');
const moderation=createModeration({pool:gamePool,enabled:extended,maxDays:Number(process.env.PW2_MODERATION_MAX_DAYS??365)});
const games=createGames({pool:gamePool,moderation,legacy:legacyGames,enabled:enableGames,sourceCompatible:sources.projectMatch!=='different',onDiagnostic:event=>console.log(JSON.stringify(event))});
if(production&&!process.env.PUBLIC_ORIGIN)throw Error('PUBLIC_ORIGIN obligatorio en producción');
const configuredOrigin=publicOrigin(process.env.PUBLIC_ORIGIN??'http://127.0.0.1:4173');
const legal=createLegalPages({enabled:process.env.PW2_LEGAL_PUBLISHED==='true'&&!googleTestOnly,directory:process.env.PW2_LEGAL_DIRECTORY});
const authSecret=process.env.CSRF_SECRET??randomBytes(32).toString('hex');
let google;
if(process.env.PW2_GOOGLE_ENABLED==='true'){
 const testOnly=googleTestOnly;
 const registrationEnabled=!testOnly&&process.env.PW2_GOOGLE_REGISTRATION_ENABLED==='true';
 if(!repository.configured||!gamePool||sources.projectMatch==='different'||sources.keyProjectMatch==='different'||!allowSessionWrites||process.env.SESSION_STORE!=='supabase')throw Error('Google requiere PostgreSQL del mismo proyecto y sesiones persistentes habilitadas');
 google=createGoogleAuth({pool:gamePool,moderation,origin:configuredOrigin,secret:authSecret,termsVersion:legal.version,registrationEnabled,provider:createGoogleProvider({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,origin:configuredOrigin,testOnly,testEmail:process.env.PW2_GOOGLE_TEST_EMAIL,onDiagnostic:event=>console.log(JSON.stringify(event))}),onDiagnostic:event=>console.log(JSON.stringify(event))});
}
const administration=createAdministration({pool:gamePool,moderation,cosmeticsEnabled,sourceCompatible:sources.projectMatch!=='different',onDiagnostic:event=>console.log(JSON.stringify(event))});
const community=createCommunity({pool:gamePool,moderation,cosmeticsEnabled,resources:EDITABLE_RESOURCES});
assertPerrilandConfiguration({enabled:process.env.PW2_PERRILAND_ENABLED==='true',projectMatch:sources.projectMatch,keyProjectMatch:sources.keyProjectMatch,databaseUrl:process.env.DATABASE_URL,sessionStore:process.env.SESSION_STORE,allowSessionWrites});
const perriland=createPerriland({pool:gamePool,moderation,obsKey:process.env.PW2_PERRILAND_OBS_KEY,enabled:process.env.PW2_PERRILAND_ENABLED==='true'&&sources.projectMatch!=='different'&&sources.keyProjectMatch!=='different'});
const perruletas=createPerruletas({pool:gamePool,moderation,schemaReady:wheelSchemaReady,obsKeys:{v4:process.env.PW2_PERRULETA_V4_OBS_KEY,classic:process.env.PW2_PERRULETA_CLASSIC_OBS_KEY}});
const news=createNews({pool:gamePool,moderation,sourceCompatible:sources.projectMatch!=='different'&&sources.keyProjectMatch!=='different'});
let raffleLobby;
const raffleMeta=room=>({count:room.count,total:room.total,phase:room.phase,prize:room.prize,winner:room.winner,drawAt:room.drawAt,winnerTicket:room.winnerTicket,entrants:room.entrants});
const handler=createBackend({onRaffleRoomChanged:async user=>{if(!raffleLobby||!perruletas.configured)return;const room=await perruletas.roomView(user,true);raffleLobby.publishMeta(room.id,raffleMeta(room));},repository,economy,games,perriland,perruletas,google,administration,moderation,community,news,legalPublished:legal.enabled,publicOrigin:configuredOrigin,sessionStore:process.env.SESSION_STORE??'memory',production,allowSessionWrites,proxySecret:process.env.PERRIWEB_PROXY_SECRET, ...(production?{csrfSecret:process.env.CSRF_SECRET}:{csrfSecret:authSecret}),onAuthDiagnostic:event=>console.log(JSON.stringify(event)),onMetric:metric=>{if(process.env.BACKEND_METRICS==='true')console.log(JSON.stringify(metric))}});
const site=serveSite({authenticate:async req=>{
 const user=await handler.authenticate(req);if(user&&moderation.enabled){const path=new URL(req.url,'http://local').pathname;const scope=gameScopeFromPath(path);if(scope){const role=scope==='PerriLand'&&user.nick==='Perrisushi'?await repository.adminAccess(user.nick):null;if(role?.is_admin!==true)await moderation.service(scope)}}return user;
},authorizeAdmin:async req=>{const user=await handler.authenticate(req);if(!user)return false;const role=await repository.adminAccess(user.nick);return role?.is_admin===true&&role.active!==false;}});
const server=http.createServer((req,res)=>{
 if(req.url==='/healthz'){res.writeHead(repository.configured?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({ready:repository.configured}));return}
 if(legal.matches(req.url))return legal.handle(req,res);
 if(req.url?.startsWith('/api/'))return handler(req,res);
 const canonical=canonicalSiteRedirect(req,configuredOrigin);
 if(canonical){res.writeHead(307,{'Location':canonical,'Cache-Control':'no-store'});res.end();return}
 return site(req,res);
});
raffleLobby=createRaffleLobbyGateway({origin:configuredOrigin,proxyCheck:req=>!process.env.PERRIWEB_PROXY_SECRET||equalText(req.headers['x-perriweb-proxy-secret'],process.env.PERRIWEB_PROXY_SECRET),authorize:async req=>{
 const user=await handler.authenticate(req);if(!user||!perruletas.configured)return null;
 await moderation?.service('raffles');const room=await perruletas.roomView(user,true);
 if(!room.admin&&(room.own.entered<=0||room.own.removed||room.phase==='standby'))return null;
 const profile=(await gamePool.query('SELECT to_jsonb(p) AS profile FROM public.shop_profiles p WHERE nick=$1',[user.nick])).rows[0]?.profile??{};
 return {id:user.nick,nick:user.nick,roundId:room.id,admin:room.admin,tickets:room.own.entered,composition:normalizedComposition({...profile,nick:user.nick},room.admin),meta:raffleMeta(room)};
}});
server.on('upgrade',(req,socket,head)=>raffleLobby.accept(req,socket,head));
perriland.attach(server,{authenticate:handler.authenticate,origin:configuredOrigin,proxySecret:process.env.PERRIWEB_PROXY_SECRET});
server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=32;
server.listen(Number(process.env.PORT??process.env.BACKEND_PORT??4177),production?'0.0.0.0':'127.0.0.1',()=>{console.log(JSON.stringify({event:'auth_connection_configuration',...connectionDiagnostics({supabaseUrl:process.env.SUPABASE_URL,databaseUrl:process.env.DATABASE_URL,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY})}));console.log(`PerriWeb: ${repository.configured?'configurado':'backend no configurado'}; sesiones ${process.env.SESSION_STORE??'memory'}`)});

for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.close();Promise.all([perriland.close(),raffleLobby.close()]).then(()=>{server.closeAllConnections();process.exit(0);},()=>{server.closeAllConnections();process.exit(1);});});
