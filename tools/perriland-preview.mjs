import http from 'node:http';
import {resolve} from 'node:path';
import {createBackend} from '../backend/app.mjs';
import {createPerriland} from '../backend/perriland/index.mjs';
import {digest} from '../backend/security.mjs';
import {serveSite} from '../backend/site.mjs';

// Clave y cuentas públicas de demostración, exclusivamente para loopback.
export const demoKey='0123456789abcdef'.repeat(4);
export const demoPassword='perriland-local-demo';
const accounts=new Map([['Alpha',false],['Beta',false],['Perrisushi',true]]);
const logos=new Map([['Alpha','logo-pelusa-1'],['Beta','logo-buho-1'],['Perrisushi','logo-perrisushi-adm']]);

export async function createPerrilandPreview({port=0,obsKey=demoKey,autoTick=true,configured=true}={}){
 const balances=new Map([...accounts.keys()].map(nick=>[nick,100]));
 const events=new Map();
 const store={
  configured,
  async access({nick}){
   return {configured,available:configured&&accounts.has(nick),isAdmin:accounts.get(nick)===true,pc:balances.get(nick),
    composition:{background:'fondo-logo-basico',logo:logos.get(nick),frame:'marco-logo-basico'}};
  },
  async open(){},
  async save(batch){
   for(const event of batch.events){
    if(events.has(event.id))continue;
    events.set(event.id,event);
    const delta={normal_coin:5,special_coin:20,void:-2}[event.kind];
    balances.set(event.nick,balances.get(event.nick)+delta);
   }
   return {balances:Object.fromEntries(balances)};
  },
  async close(){}
 };
 const repository={
  configured:true,
  access:async nick=>accounts.has(nick)?{nick,active:true,is_admin:accounts.get(nick),code_hash:digest(demoPassword)}:null,
  player:async nick=>accounts.has(nick)?{nick,active:true}:null,
  inventory:async nick=>({pc:balances.get(nick)}),
  profile:async()=>null
 };
 const perriland=createPerriland({store,obsKey,autoTick});
 let api,site;
 const server=http.createServer((req,res)=>req.url.startsWith('/api/')?api(req,res):site(req,res));
 await new Promise((ready,reject)=>{
  server.once('error',reject);
  server.listen(port,'127.0.0.1',ready);
 });
 const base='http://127.0.0.1:'+server.address().port;
 api=createBackend({repository,perriland,publicOrigin:base,csrfSecret:'perriland-local-preview-secret-'.repeat(2)});
 site=serveSite({root:resolve(import.meta.dirname,'..'),authenticate:api.authenticate});
 perriland.attach(server,{authenticate:api.authenticate,origin:base});
 return {base,server,perriland,balances,events,async close(){
  await perriland.close();
  server.closeAllConnections();
  await new Promise(ready=>server.close(ready));
 }};
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
 const preview=await createPerrilandPreview({port:4186});
 console.log('Web: '+preview.base+'/games/perriland/index.html');
 console.log('OBS: '+preview.base+'/games/perriland/obs.html#'+demoKey);
 console.log('Cuentas: Alpha, Beta o Perrisushi. Contraseña: '+demoPassword);
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>preview.close());
}

