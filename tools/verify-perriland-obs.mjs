import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {createFrontendServer} from '../dev-server.mjs';
import {createPerrilandPreview,demoKey,demoPassword} from './perriland-preview.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PERRILAND_PLAYWRIGHT || 'playwright');
const preview=await createPerrilandPreview();
const {base,perriland:{room},events,balances}=preview;
const obsPath='/games/perriland/obs.html', webPath='/games/perriland/index.html';
const endpoint=base.replace('http:','ws:')+'/perriland/obs/socket';
const protocols=['pw2-perriland-obs','key.'+demoKey];
const connect=(url=endpoint,offered=protocols,origin=base,headers={})=>new WebSocket(url,offered,{headers:{...headers,Origin:origin}});
const reject=async (...args)=>{
 const ws=connect(...args);
 const [error]=await once(ws,'error');
 assert.match(error.message,/403/);
};
let browser,pixelReader;
const errors=[];
function watch(page){page.on('pageerror',error=>errors.push(error.message));}
async function signIn(context,nick){
 const response=await context.request.post(base+'/api/auth/login',{headers:{Origin:base},data:{nick,password:demoPassword}});
 assert.equal(response.status(),200,await response.text());
}
async function alpha(page,x,y){
 return page.locator('#scene').evaluate((canvas,[x,y])=>canvas.getContext('2d').getImageData(x,y,1,1).data[3],[x,y]);
}
async function screenshotPixel(screenshot,x,y){
 return pixelReader.evaluate(async ({data,x,y})=>{
  const image=new Image();
  image.src='data:image/png;base64,'+data;
  await image.decode();
  const pixel=document.createElement('canvas');
  pixel.width=pixel.height=1;
  const context=pixel.getContext('2d');
  context.drawImage(image,-x,-y);
  return Array.from(context.getImageData(0,0,1,1).data);
 },{data:screenshot.toString('base64'),x,y});
}
try{
 await reject(endpoint,[]);
 await reject(endpoint,['pw2-perriland-obs','key.'+'1'.repeat(64)]);
 await reject(endpoint,protocols,'https://otro.invalid');
 await reject(base.replace('http:','ws:')+'/perriland/socket',protocols);
 const disabled=await createPerrilandPreview({configured:false});
 try{
  await reject(disabled.base.replace('http:','ws:')+'/perriland/obs/socket',protocols,disabled.base);
 }finally{await disabled.close();}
 const revoked=await createPerrilandPreview({obsKey:'f'.repeat(64)});
 try{
  await reject(revoked.base.replace('http:','ws:')+'/perriland/obs/socket',protocols,revoked.base);
 }finally{await revoked.close();}
 const proxy=createFrontendServer({apiTarget:base});
 await new Promise(ready=>proxy.listen(0,'127.0.0.1',ready));
 try{
  const arrived=once(preview.server,'upgrade');
  const proxied=connect('ws://127.0.0.1:'+proxy.address().port+'/perriland/obs/socket',protocols,base,{Cookie:'pw2_session=not-forwarded'});
  await once(proxied,'open');
  assert.equal((await arrived)[0].headers.cookie,undefined);
  const closed=once(proxied,'close');
  proxied.close();
  await closed;
 }finally{
  proxy.closeAllConnections();
  await new Promise(ready=>proxy.close(ready));
 }
 const observer=connect();
 const first=once(observer,'message');
 await once(observer,'open');
 assert.equal(observer.protocol,'pw2-perriland-obs');
 assert.deepEqual(JSON.parse((await first)[0]).players,[]);
 assert.equal(room.opened,false);
 assert.equal(room.timer,null);
 assert.equal(room.seq,0);
 const disconnected=once(observer,'close');
 observer.send(JSON.stringify({type:'spawn_slime',x:500,y:500}));
 assert.deepEqual((await disconnected).map(String),['1008','read_only']);
 assert.equal(room.world.enemies.list().length,0);
 assert.equal(events.size,0);
 const store=await fetch(base+'/api/store/buy',{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Authorization:'Bearer '+demoKey},body:'{}'});
 assert.equal(store.status,401);

 browser=await chromium.launch({channel:'msedge',headless:true});
 pixelReader=await browser.newPage();
 const obs=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 watch(obs);
 const obsRequests=[];
 obs.on('request',request=>obsRequests.push(request.url()));
 await obs.goto(base+obsPath);
 assert.equal(await alpha(obs,950,990),0);
 await obs.goto(base+obsPath+'#'+demoKey);
 await obs.reload();
 await obs.waitForFunction(()=>overlayTest.state?.players.length===0);
 assert.equal(room.opened,false);
 await obs.waitForFunction(()=>document.querySelector('#scene').getContext('2d').getImageData(950,990,1,1).data[3]===255);
 const composite=await obs.screenshot({omitBackground:true});
 assert.equal(await alpha(obs,960,50),0);
 assert.deepEqual(await screenshotPixel(composite,960,50),[0,0,0,0]);
 assert.equal(await alpha(obs,950,990),255);
 assert.equal(await obs.locator('body > *').count(),1);
 assert.deepEqual(await obs.locator('#scene').boundingBox(),{x:0,y:0,width:1920,height:1080});
 await obs.evaluate(()=>{document.documentElement.style.background='rgb(235, 40, 150)';});
 assert.deepEqual(await screenshotPixel(await obs.screenshot(),960,50),[235,40,150,255]);
 await obs.evaluate(()=>{document.documentElement.style.background='';});

 const web=await browser.newPage({viewport:{width:1440,height:900}});
 watch(web);
 assert.equal((await web.request.get(base+webPath,{maxRedirects:0})).status(),303);
 await signIn(web.context(),'Alpha');
 await web.goto(base+webPath);
 await web.waitForFunction(()=>perrilandTest.state?.players.length===1);
 const id=await web.evaluate(()=>perrilandTest.me);
 await obs.waitForFunction(id=>overlayTest.state?.players[0]?.id===id,id);
 const beta=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 watch(beta);
 await signIn(beta.context(),'Beta');
 await beta.goto(base+webPath);
 await beta.waitForFunction(()=>perrilandTest.state?.players.length===2);
 const w=room.world;
 await room.serial(()=>{
  w.enemies.setAuto(false);
  w.extras.spawn();
  const p=w.get(id);
  Object.assign(w.extras.coin,{x:p.x,y:p.y,grounded:true});
 });
 await web.waitForFunction(()=>perrilandTest.state?.players.find(p=>p.id===perrilandTest.me)?.pc===105);
 assert.equal(events.size,1);
 const beforeMove=w.get(id).x;
 await web.evaluate(()=>perrilandTest.send({type:'input',x:1,y:0}));
 await obs.waitForFunction(([id,x])=>overlayTest.state?.players.find(p=>p.id===id)?.x>x+20,[id,beforeMove]);
 await beta.waitForFunction(([id,x])=>perrilandTest.state?.players.find(p=>p.id===id)?.x>x+20,[id,beforeMove]);
 await web.evaluate(()=>perrilandTest.send({type:'input',x:0,y:0}));
 await room.serial(()=>{
  w.paused=true;
  w.enemies.spawn(500,500);
  w.bombs.spawn(700,500);
  w.jetpacks.spawn(800,500);
  w.extras.spawn(w.time,true);
  Object.assign(room.actors.get('Alpha'),{flag:'flag-hi',flagUntil:w.time+3});
 });
 await Promise.all([
  obs.waitForFunction(()=>overlayTest.state?.paused&&overlayTest.state?.jetpacks.items.length===1),
  web.waitForFunction(()=>perrilandTest.state?.paused&&perrilandTest.state?.jetpacks.items.length===1)
 ]);
 const a=await obs.evaluate(()=>overlayTest.state);
 const b=await web.evaluate(()=>perrilandTest.state);
 assert.equal(a.time,b.time);
 for(const key of ['slimes','bombs','jetpacks','coin','specialCoin','particles','popups'])assert.deepEqual(a[key],b[key]);
 for(const p of a.players){
  assert.equal('pc' in p,false);
  assert.equal('name' in p,false);
  const shared=b.players.find(q=>q.id===p.id);
  for(const key of ['x','y','pose','perrilogo'])assert.deepEqual(p[key],shared[key]);
  assert.equal(p.y+75,954);
 }
 assert.equal('you' in a,false);
 assert.equal('prediction' in a,false);
 await obs.reload();
 await obs.waitForFunction(()=>overlayTest.state?.players.length===2);
 for(const socket of room.observers)socket.close(1012);
 await obs.waitForFunction(()=>overlayTest.state===null);
 await obs.waitForFunction(()=>overlayTest.state?.players.length===2);
 await web.reload();
 await web.waitForFunction(id=>perrilandTest.me===id&&perrilandTest.state?.players.length===2,id);
 assert.equal(room.actors.size,2);
 assert.equal(balances.get('Alpha'),105);
 assert.equal(events.size,1);

 const stage=await web.locator('#stage').evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
 assert.match(stage,/valle\.svg/);
 const webScene=await web.locator('#scene').boundingBox();
 const webScale=Math.min(webScene.width/1920,webScene.height/1080);
 const sky=[Math.round(webScene.x+webScene.width/2),Math.round(webScene.y+(webScene.height-1080*webScale)/2+50*webScale)];
 const skyPixel=await screenshotPixel(await web.screenshot(),...sky);
 assert.ok(skyPixel[1]>skyPixel[0]+15 && skyPixel[3]===255);
 assert.equal(await alpha(web,960,50),0);
 assert.equal(await web.locator('#admin').isVisible(),false);

 let mockedRequests=0;
 await web.context().route('https://player.twitch.tv/**',route=>{
  mockedRequests++;
  const url=new URL(route.request().url());
  assert.equal(url.searchParams.get('parent'),'127.0.0.1');
  assert.equal(url.searchParams.get('channel'),'perrisushi');
  assert.equal(url.searchParams.get('autoplay'),'false');
  return route.fulfill({contentType:'text/html',body:'<title>Simulación del reproductor oficial</title>'});
 });
 assert.equal(await web.locator('#twitch-player iframe').count(),0);
 assert.equal(mockedRequests,0);
 await web.locator('#live summary').click();
 const iframe=web.locator('#twitch-player iframe');
 await iframe.waitFor();
 await web.frameLocator('#twitch-player iframe').locator('title').waitFor({state:'attached'});
 const [stageBox,playerBox]=await Promise.all([web.locator('#stage').boundingBox(),iframe.boundingBox()]);
 assert.ok(stageBox.x+stageBox.width<=playerBox.x);
 assert.ok(playerBox.width>=400&&playerBox.height>=300);
 assert.equal(mockedRequests,1);
 await web.locator('#live summary').click();
 await iframe.waitFor({state:'detached'});

 await beta.locator('#live summary').click();
 assert.equal(await beta.locator('#twitch-player iframe').count(),0);
 assert.equal(await beta.locator('#live a').isVisible(),true);
 assert.equal(await beta.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await beta.context().route('https://player.twitch.tv/**',route=>route.fulfill({body:'Twitch local'}));
 await beta.setViewportSize({width:844,height:390});
 const mobilePlayer=beta.locator('#twitch-player iframe');
 await mobilePlayer.waitFor();
 const mobileBox=await mobilePlayer.boundingBox();
 const mobileStage=await beta.locator('#stage').boundingBox();
 assert.ok(mobileBox.y>=mobileStage.y+mobileStage.height);
 assert.ok(mobileBox.width>=400&&mobileBox.height>=300);
 await beta.setViewportSize({width:390,height:844});
 await mobilePlayer.waitFor({state:'detached'});

 const live=await browser.newPage({viewport:{width:1440,height:900}});
 await signIn(live.context(),'Perrisushi');
 await live.goto(base+'/#games');
 await live.locator('[data-game="PerriLand"] .game-launch').click();
 const game=live.frameLocator('iframe[src="'+webPath+'"]');
 await game.locator('#admin').waitFor({state:'visible'});
 await obs.waitForFunction(()=>overlayTest.state?.players.length===3);
 const request=live.waitForResponse(r=>r.url().startsWith('https://player.twitch.tv/'),{timeout:12000})
  .then(async response=>{
   const player=game.frameLocator('#twitch-player iframe');
   const title=await player.locator('title').textContent({timeout:4000}).catch(()=>null);
   await delay(2500);
   const text=await player.locator('body').innerText({timeout:2000}).catch(()=>null);
   return {status:response.status(),title,text:text?.trim().slice(0,300)};
  })
  .catch(error=>({error:error.name}));
 await game.locator('#live summary').click();
 const twitch=await request;

 await room.serial(()=>{w.paused=false;});
 await obs.waitForFunction(()=>overlayTest.state?.paused===false);
 await obs.bringToFront();
 await obs.evaluate(()=>overlayTest.resetMetrics());
 await delay(2200);
 const metrics=await obs.evaluate(()=>overlayTest.metrics);
 assert.ok(metrics.frames>50);
 assert.deepEqual(errors,[]);
 assert.ok(obsRequests.every(url=>url.startsWith(base)&&!url.includes('/api/')));
 console.log(JSON.stringify({checks:'Acceso, alfa PNG y canvas, fondo, colisiones, estado, reconexión, economía en memoria y Twitch responsive',actors:room.actors.size,events:events.size,skyPixel,playerBox,mobileBox,metrics,twitch},null,2));
}finally{
 await browser?.close();
 await preview.close();
}



