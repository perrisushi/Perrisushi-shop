import '../games/perriland/access-control.js';
import {startAuthenticatedUI,measuredLoad} from './services/startup.js';
import {renderPerrilogo,renderCosmeticCollection} from './services/perrilogo.js';
import {createAdminTools} from './services/admin-ui.js';
import {initializeGlobalScale,designRect,desktopScaleActive} from './global-scale.js';
import {createNotificationCenter,mergeNotifications,notificationCard,notificationDate} from './services/notifications.js';
import { normalizeRoute, routeTitles } from './routes.js';
import {createGameWindow,mobileGameView} from './game-window.js';
import {createApiClient,oauthCallbackPath} from './services/api-client.js';
import {escapeText,logoId,message,stateNotice,pager,dataState,setPageData,renderUserRows,renderLiveUsers,renderLiveInventory,renderLiveShop,renderLiveRaffles,shopSelection,renderSelectedAchievement,renderProfileAchievements} from './services/live-ui.js';
import {itemDetails,gameDescriptions} from './services/help-content.js';
import './sele-assistant-native.js';
import {createHomeNotices} from './home-notices.js';
import {mountNewsWriting,readNewsWriting} from './news-writing.js';
import {normalizeNewsDocument,plainNewsDocument,NEWS_BODY_LIMIT} from './news-format.js';
import {renderNews,newsBodyMarkup,newsId,isPublishedNewsId,newsEditorMarkup,newsImageUrl,makeNewsImage} from './news.js';
initializeGlobalScale();
const api=createApiClient({onSessionExpired:error=>errorState(error??{code:'session_expired'})});
const homeNotices=createHomeNotices({api,stage:document.querySelector('#contenido'),scene:document.querySelector('#app'),siteOverlay:document.querySelector('#overlay-layer')});
const adminTools=createAdminTools({api,open:type=>openModal(type),repaint:()=>{if(modalKind?.startsWith('admin:')){const card=overlay.querySelector('.modal-card');if(card){card.innerHTML=adminTools.markup();card.querySelector('.modal-close')?.focus({preventScroll:true})}}},onChange:operation=>{if(operation.action==='control')void refreshCommunity(true);if(operation.action==='notice')void notificationCenter.refresh();else void loadCurrentRoute(normalizeRoute(location.hash))}});
let session=null,sessionState={status:'loading'},profileState={status:'loading'},sessionEpoch=0,routeEpoch=0,modalKind=null,logoutPending=false,logoutError=null,gameBootstrap=null;
let googleConfig={enabled:false,legalPublished:false},googlePending=null,googleLinked=null,googleNotice='',googleUntil=null;
let communityState={enabled:false},communityLastCheck=0,selectedRaffleTab='buy';
let openingGame=false,gameLaunchEpoch=0;
const containerOperations=new Map();
const openableContainers=['perri_cofres','perri_cofres_minijuego','bolsa_gemas','bolsa_chatarra','bolsa_especial','cajita_armas'];
const remoteStates={};
let notificationObserver=null,notificationReadTimer=null,notificationModalEpoch=0;
const notificationCenter=createNotificationCenter({api,isActive:()=>Boolean(session)&&document.visibilityState==='visible',onPending:pending=>{
 const bell=document.querySelector('.notification-trigger');bell.classList.toggle('has-unread',pending);bell.setAttribute('aria-label',pending?'Notificaciones nuevas pendientes':'Notificaciones');
},onViewed:id=>{const state=remoteStates.notifications;if(state?.items)state.items=state.items.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item)},onError:()=>{
 const status=overlay.querySelector('.notification-status');if(status){status.innerHTML='No se pudo guardar la lectura. <button type="button" class="textured-button" data-action="retry-notifications">Reintentar</button>';}
}});
const refreshNotifications=()=>{if(document.visibilityState==='visible'){if(session&&['inventory','shop'].includes(normalizeRoute(location.hash)))void loadCurrentRoute(normalizeRoute(location.hash));void refreshCommunity();void notificationCenter.refresh();if(modalKind==='notifications')observeNotificationCards()}};
document.addEventListener('visibilitychange',refreshNotifications);
window.addEventListener('focus',refreshNotifications);
function notificationVisible(element){
 if(modalKind!=='notifications'||!element.isConnected||overlay.hidden||document.visibilityState!=='visible')return false;
 const r=element.getBoundingClientRect(),list=overlay.querySelector('.notification-list'),b=list.getBoundingClientRect();
 return r.bottom>b.top&&r.top<Math.min(b.bottom,innerHeight);
}
function scheduleNotificationRead(){
 clearTimeout(notificationReadTimer);const epoch=notificationModalEpoch;
 notificationReadTimer=setTimeout(()=>{
  if(epoch!==notificationModalEpoch||modalKind!=='notifications')return;
  overlay.querySelectorAll('[data-notification-id]').forEach(element=>{if(notificationVisible(element))void notificationCenter.markViewed(element.dataset.notificationId,()=>notificationVisible(element))});
 },120);
}
function observeNotificationCards(){
 notificationObserver?.disconnect();clearTimeout(notificationReadTimer);
 if(modalKind!=='notifications'||document.visibilityState!=='visible')return;
 const list=overlay.querySelector('.notification-list');if(!list)return;
 list.removeEventListener('scroll',scheduleNotificationRead);list.addEventListener('scroll',scheduleNotificationRead,{passive:true});
 notificationObserver=new IntersectionObserver(scheduleNotificationRead,{root:list,threshold:0});
 overlay.querySelectorAll('[data-notification-id]').forEach(el=>notificationObserver.observe(el));
 scheduleNotificationRead();
}

const ASSETS = './public/assets/';
const stage = document.querySelector('#contenido');
const overlay = document.querySelector('#overlay-layer');
const gameWindow=createGameWindow({overlay});
const sessionOptions = document.querySelector('#session-options');
const musicButton = document.querySelector('[data-action="music"]');
const backgroundMusic = document.querySelector('#background-music');
const profileBadge = document.querySelector('.profile-badge');
let selectedComposition={},cosmeticTab='logo',cosmeticDraft=null;
// Solo identificadores del catálogo. Nunca construir una URL de avatar con un valor sin validar.
const ALLOWED_AVATARS = new Set(['abeja-1','abuela-1','amparo-1','buho-1','cabra-1','cami-1','croqueta-1','esq-1','estresario-1','gato-1','panda-1','pelusa-1','perriweb1','slime-1','slime-2','perrisushi-adm']);
let selectedAvatar = 'perriweb1';
function avatarMarkup(id,className='') {if(session&&!profileState.cosmetics&&profileState.cosmeticsEnabled!==false)return `<span class="perrilogo-composition perrilogo-preview ${className}" role="status" aria-label="Cargando Perrilogo" aria-busy="true"></span>`;return renderPerrilogo({...selectedComposition,logo:'logo-'+id},'perrilogo-preview '+className)}
/** Se llamará después de autenticar la sesión y leer el avatar verificado del usuario. */
export function setAuthenticatedProfile(profile) {
  const id = profile?.authenticated === true ? (profileState.cosmetics?.selected?.logo?.replace(/^logo-/,'')??profile.avatarId) : null;
  selectedAvatar = ALLOWED_AVATARS.has(id) ? id : 'perriweb1';
  selectedComposition=profile?.authenticated===true?(profileState.cosmetics?.selected??{logo:'logo-'+selectedAvatar}):{logo:'logo-perriweb1'};
  profileBadge.querySelectorAll('.avatar-image,.avatar-frame,.perrilogo-composition').forEach(el=>el.remove());profileBadge.insertAdjacentHTML('afterbegin',profile?.authenticated===true&&!profileState.cosmetics&&profileState.cosmeticsEnabled!==false?'<span class="perrilogo-composition" role="status" aria-label="Cargando Perrilogo" aria-busy="true"></span>':renderPerrilogo(selectedComposition));
  profileBadge.setAttribute('aria-label', profile?.authenticated === true && profile?.displayName ? 'Perfil de ' + String(profile.displayName).slice(0,80) : 'Entrar en tu cuenta');
  profileBadge.dataset.authenticated = profile?.authenticated === true ? 'true' : 'false';
}
setAuthenticatedProfile(null);
// Una sola preferencia para la web y los minijuegos del mismo origen.
const MUSIC_ENABLED_STORAGE_KEY = 'perri-shop-music-enabled-v2';
let musicEnabled = localStorage.getItem(MUSIC_ENABLED_STORAGE_KEY) === 'on';
function renderMusicOption(){ musicButton.textContent = musicEnabled ? 'Apagar música' : 'Encender música'; musicButton.setAttribute('aria-pressed', String(musicEnabled)); }
function saveMusicOption(){ localStorage.setItem(MUSIC_ENABLED_STORAGE_KEY,musicEnabled?'on':'off');renderMusicOption(); }
async function toggleMusic() {
  if(musicEnabled){backgroundMusic.pause();musicEnabled=false;saveMusicOption();return;}
  backgroundMusic.volume = 0.5;
  try {await backgroundMusic.play();musicEnabled=true;saveMusicOption();}
  catch {musicEnabled=false;openModal('music-error');}
  renderMusicOption();
}
window.addEventListener('storage',event=>{if(event.key!==MUSIC_ENABLED_STORAGE_KEY)return;musicEnabled=event.newValue==='on';renderMusicOption();if(musicEnabled){backgroundMusic.volume=0.5;void backgroundMusic.play().catch(()=>{})}else backgroundMusic.pause()});
window.addEventListener('pointerdown',()=>{if(musicEnabled&&backgroundMusic.paused)void backgroundMusic.play().catch(()=>{})},{passive:true});
window.addEventListener('keydown',()=>{if(musicEnabled&&backgroundMusic.paused)void backgroundMusic.play().catch(()=>{})});
if(musicEnabled){backgroundMusic.volume=0.5;void backgroundMusic.play().catch(()=>{})}

const menuToggle = document.querySelector('.nav-toggle');
let lastFocus = null;

const imageButton = (image, route, label, extension = 'webp') => `
  <button class="art-menu-button" type="button" data-route="${route}" aria-label="${label}">
    <img src="${ASSETS}${image}.${extension}" alt="" draggable="false" />
    <span class="sr-only">${label}</span>
  </button>`;

function homeView() {
  return `<section class="home-menu" aria-label="Menú principal">${communityState.announcement?`<aside class="community-announcement" role="status"><span>${escapeText(communityState.announcement.length>40?communityState.announcement.slice(0,37)+'…':communityState.announcement)}</span><button type="button" class="textured-button" data-action="community-notice" aria-label="Leer aviso completo de la comunidad">Leer</button></aside>`:''}
      <div class="home-links">
        ${imageButton('menu-boton-perfil','profile','Mi perfil','png')}
        ${imageButton('menu-boton-usuarios','users','Usuarios','png')}
        ${imageButton('menu-boton-inventario','inventory','Inventario','png')}
        ${imageButton('menu-boton-minijuegos','games','Minijuegos','png')}
        ${imageButton('menu-boton-tienda','shop','Tienda','png')}
        ${imageButton('menu-boton-sorteo','raffles','Sorteo','png')}
      </div>
  </section>`;
}

function shellView(route, content, {back='home',backLabel='Volver al inicio',boardClass='',headerActions=''}={}) {
  return `<section class="content-board ${boardClass}" aria-label="${routeTitles[route]}">
    <header class="content-header">
      <button type="button" class="back-button" data-route="${back}" aria-label="${backLabel}"><img src="${ASSETS}boton-atras.webp" alt="" /></button>
      <div><h1>${routeTitles[route]}</h1></div>${adminTools.entry(route)}${headerActions}
    </header>
    <div class="content-scroll">${content}</div>
  </section>`;
}

function emptyNotice(title, details, icon = '') {
  const symbol = icon ? `<span class="empty-symbol" aria-hidden="true">${icon}</span>` : '';
  return `<div class="empty-notice">${symbol}<h2>${title}</h2><p>${details}</p></div>`;
}

const profileIcons={
 album:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 6"/>',
 history:'<path d="M3 12a9 9 0 1 1 3 6.7M3 6v6h6m3-5v5l3 2"/>',
 notifications:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 13h4"/>',
 karma:'<path d="M20.8 8.6c0 4.1-5.8 7.7-8.8 10-3-2.3-8.8-5.9-8.8-10a4.4 4.4 0 0 1 8.8-.6 4.4 4.4 0 0 1 8.8.6Z"/>'
};
function profileIcon(name){
 return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${profileIcons[name]}</svg>`;
}
const profileNumber=new Intl.NumberFormat('es-ES',{useGrouping:'always'});
function profileStat(label,value,icon,kind){
 const count=Number.isSafeInteger(value)?profileNumber.format(value):value;
 return `<div class="profile-stat profile-stat--${kind}"><span class="profile-stat-icon" aria-hidden="true">${icon}</span><div><dt>${label}</dt><dd>${escapeText(count??'—')}</dd></div></div>`;
}
function profileView(){
 const logo=file=>`<img src="${ASSETS}${file}" alt="" width="24" height="24" />`;
 return shellView('profile', `<div class="profile-grid profile-dossier">
 <div class="profile-banner"><div class="profile-emblem">${avatarMarkup(selectedAvatar)}</div><div class="profile-identity"><h2>${escapeText(session?.nick)}</h2>${renderSelectedAchievement(profileState.profile)}</div><button class="profile-control profile-customize" type="button" data-action="album">${profileIcon('album')}<span>Cambiar Perrilogo</span></button></div>
 ${profileState.status==='ready'?'':stateNotice(profileState)}
 <dl class="profile-stats">
 ${profileStat('PerriCoins',profileState.balances?.pc,logo('objeto-moneda.webp'),'coins')}
 ${profileStat('Gemas',profileState.balances?.gemas,logo('objeto-gemas.webp'),'gems')}
 ${profileStat('Karma',profileState.profile?.karma,profileIcon('karma'),'karma')}
 </dl>${renderProfileAchievements(profileState.profile)}
 <div class="profile-utilities"><button class="profile-control" type="button" data-action="history">${profileIcon('history')}<span>Historial</span></button><button class="profile-control" type="button" data-action="notification-history">${profileIcon('notifications')}<span>Historial de notificaciones</span></button>
 ${googleConfig.enabled?`<div class="profile-google">${googleLinked===true?'<span class="profile-google-linked">Google vinculado</span>':`<button type="button" class="profile-control" data-action="${googleLinked===null?'google-status':'link-google'}">${logo('google-g.webp')}<span>${googleLinked===null?'Comprobar vinculación de Google':'Vincular Google'}</span></button>`}</div>`:''}</div>
 ${googleConfig.enabled&&googleNotice==='linked'?'<p class="profile-google-linked" role="status">Tu cuenta de Google se ha vinculado.</p>':''}</div>`);
}

function usersView() {
  return shellView('users', renderLiveUsers());
}

// El panel utiliza el hueco real entre cabecera y redes, sin modificar ninguno de ellos.
function fitInteriorPanel(){
 const scene=stage.closest('.scene'),board=stage.querySelector('.content-board');
 const active=Boolean(board&&!board.querySelector('.pw04-inventory')&&!stage.classList.contains('show-home'));
 stage.classList.toggle('interior-layout',active);if(!active)return;
 const r=designRect(scene),gap=12;
 const header=designRect(scene.querySelector('.topbar'));
 const social=[...scene.querySelectorAll('.social-preview')].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
 const bottom=social.length?Math.min(...social.map(el=>designRect(el).top)):r.bottom-24;
 stage.style.setProperty('--panel-top',Math.max(0,header.bottom-r.top-scene.clientTop+gap)+'px');
 stage.style.setProperty('--panel-bottom',Math.max(24,r.bottom-bottom-scene.clientTop+gap)+'px');
}
let panelFrame=0;
function scheduleInteriorFit(){cancelAnimationFrame(panelFrame);panelFrame=requestAnimationFrame(fitInteriorPanel)}
const panelSpaceObserver=new ResizeObserver(scheduleInteriorFit);
for(const element of document.querySelectorAll('.scene,.topbar,.scene-footer'))panelSpaceObserver.observe(element);
window.addEventListener('resize',scheduleInteriorFit);

function inventoryView() {
  const recoveries=openableContainers.filter(id=>pendingContainer(id)&&!(dataState.inventory.inventory?.[id]>0));
  const links=recoveries.length?`<div class="inventory-recovery">${recoveries.map(id=>`<button type="button" class="textured-button" data-live-item="${id}">Consultar apertura: ${escapeText(itemDetails(id).name)}</button>`).join('')}</div>`:'';
  return shellView('inventory',renderLiveInventory().replace('<div class="pw04-inventory-main"',links+'<div class="pw04-inventory-main"'));
}

function gamesView() {
  const games = [
    ['menu-duelos','PerriDuelos','Duelos al azar'],
    ['boton-perripet','PerriPet','Cuidado de criaturas'],
    ['boton-perricasilla','PerriCasillas','Tablero de premios'],
    ['boton-perrirpg','PerriRPG','Combate por turnos']
  ];
  const arrow='<svg class="game-enter-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5"/></svg>';
  return shellView('games', `<div class="games-grid games-catalog">
   ${games.map(([file,name,description])=>`<article class="game-tile" data-game="${name}">
    <button type="button" class="game-launch" aria-label="Abrir ${name}">
     <span class="game-art"><img src="${ASSETS}${file}.webp" alt="" loading="lazy" decoding="async" /></span>
     <span class="game-caption"><span>${description}</span>${arrow}</span>
    </button>
    <button type="button" class="game-help" data-game-help="${name}" aria-label="Información de ${name}" aria-haspopup="dialog">?</button>
   </article>`).join('')}
   <div class="perriland-entry">
    <article class="game-tile" data-game="PerriLand"><button type="button" class="game-launch" aria-label="Abrir PERRILAND">
     <svg class="perriland-mark" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 32 12-18 7 11 5-8 10 15H3Zm9-13 3 2 3-2"/><circle cx="27" cy="10" r="3"/></svg>
     <span class="perriland-name">PERRILAND</span>${arrow}
    </button></article>
    ${session?.nick==='Perrisushi'?'<div class="perriland-access" data-perriland-access hidden><output data-perriland-state aria-live="polite"></output><button type="button" class="textured-button" data-perriland-toggle disabled>Abrir PERRILAND</button><p class="perriland-access-status" data-perriland-access-status role="alert"></p></div>':''}
   </div>
  </div>`);
}


// Control sobre la tarjeta de Minijuegos; la autorización siempre procede del servidor.
function mountPerrilandAccess(){
 const slot=stage.querySelector('[data-perriland-access]');if(!slot||session?.nick!=='Perrisushi')return;
 const generation=sessionEpoch,label=slot.querySelector('[data-perriland-state]'),button=slot.querySelector('[data-perriland-toggle]'),notice=slot.querySelector('[data-perriland-access-status]');
 const current=()=>generation===sessionEpoch&&slot.isConnected&&session?.nick==='Perrisushi';
 const control=new window.PerrilandAccessControl({button,label,getCsrf:()=>api.getCsrfToken(),
  beforeChange:()=>{notice.textContent='';},
  onError:text=>{if(current())notice.textContent=text;},
  onChange:()=>{if(current()){api.invalidate(['community','admin']);void refreshCommunity(true);}}
 });
 void api.getPerrilandContext().then(info=>{if(!current())return;control.sync(info);slot.hidden=!info.isAdmin;}).catch(()=>{if(current())slot.hidden=true;});
}

function shopView() {
  return shellView('shop', renderLiveShop());
}

function rafflesView() {return `<section class="content-board raffle-board" aria-label="Sorteos">
 <header class="content-header"><button type="button" class="back-button" data-route="home" aria-label="Volver al inicio"><img src="${ASSETS}boton-atras.webp" alt="" /></button><h1>Sorteos</h1>${adminTools.entry('raffles')}
 <div class="raffle-tabs" role="tablist" aria-label="Sorteos">
 <button type="button" role="tab" id="raffle-buy-tab" aria-controls="raffle-buy-panel" aria-selected="true" data-raffle-tab="buy">COMPRAR</button>
 <button type="button" role="tab" id="raffle-room-tab" aria-controls="raffle-room-panel" aria-selected="false" tabindex="-1" data-raffle-tab="room">SALA SORTEO</button>
 </div></header><div class="content-scroll">${renderLiveRaffles()}</div></section>`}
function selectStoreItem(group,value,focus=false){
 const allowed=group==='tab'?['cosmetics','utility']:['backgrounds','frames'];if(!allowed.includes(value))return;
 shopSelection[group==='tab'?'tab':'category']=value;
 const root=stage.querySelector('.perri-store');if(!root)return;
 root.querySelectorAll(`[data-store-${group}]`).forEach(button=>{const active=button.dataset[group==='tab'?'storeTab':'storeCategory']===value;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;if(active&&focus)button.focus({preventScroll:true})});
 if(group==='tab')root.querySelectorAll('.store-panel').forEach(panel=>panel.hidden=panel.id!=='store-panel-'+value);
 else root.querySelectorAll('[data-store-items]').forEach(panel=>panel.hidden=panel.dataset.storeItems!==value);
}
function selectRaffleTab(value,focus=false){
 const board=stage.querySelector('.raffle-board');if(!board||!['buy','room'].includes(value))return;selectedRaffleTab=value;
 board.querySelectorAll('[data-raffle-tab]').forEach(tab=>{const selected=tab.dataset.raffleTab===value;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;if(selected&&focus)tab.focus()});
 board.querySelectorAll('[data-raffle-panel]').forEach(panel=>panel.hidden=panel.dataset.rafflePanel!==value);
 if(value==='room')void loadRaffleRoom(board.querySelector('[data-raffle-room]'));
}
const raffleRoomErrors={raffle_closed:'Las inscripciones están cerradas.',raffle_state:'La ronda ha cambiado. Actualiza la sala.',insufficient_tickets:'La cuenta no tiene tantos boletos.',not_found:'No hay una cuenta activa con ese nick.',room_removed:'Administración ha retirado tu inscripción.',admin_required:'Esta acción es solo para administración.'};
function paintRaffleRoom(el,r){
 const open=r.phase==='open',qty=r.own.entered||r.own.available;
 const button=(label,attr='')=>`<button type="button" class="textured-button" ${attr}>${label}</button>`;
 const form=(op,html)=>`<form data-room-op="${op}">${html}</form>`;
 const submit=label=>`<button class="textured-button" type="submit">${label}</button>`;
 el.innerHTML=`
 <div class="raffle-room-row"><strong>${({open:'Inscripciones abiertas',closed:'Inscripciones cerradas',finished:'Sorteo cerrado',standby:'Inscripciones aún no abiertas'})[r.phase]??''}</strong>${button('Actualizar','data-room-refresh')}</div>
 ${r.prize?`<p>Premio: <strong>${escapeText(r.prize)}</strong></p>`:''}
 ${r.winner?`<p>Ganador: <strong>${escapeText(r.winner)}</strong></p>`:''}
 ${r.phase!=='standby'?`<p>${r.count} participantes · ${r.total} boletos inscritos</p><p>Tus boletos inscritos: <strong>${r.own.entered} de ${r.own.available}</strong></p>`:''}
 ${open&&r.own.removed?'<p>Administración ha retirado tu inscripción.</p>':open&&r.own.available>0?form('self',`<label>Boletos <input type="number" inputmode="numeric" name="tickets" min="1" max="${r.own.available}" value="${qty}" required></label>${submit(r.own.entered?'Guardar boletos':'Unirme')}${r.own.entered?button('Retirar mis boletos','data-room-withdraw'):''}`):open?'<p>Necesitas al menos un boleto para unirte.</p>':''}
 ${r.admin||r.own.entered>0?button('Entrar a la sala','data-room-enter'):''}
 <p role="status" data-room-feedback></p>
 ${r.admin&&r.phase!=='finished'?`<details class="raffle-room-admin" ${el.querySelector('details')?.open?'open':''}><summary>Administrar sala</summary>
 <p>Asignar boletos no cambia el inventario. La extracción se hace desde Perruleta 4.0 al cerrar la sala.</p>
 ${form(open?'close':'open',submit(open?'Cerrar inscripciones':r.phase==='closed'?'Reabrir inscripciones':'Abrir inscripciones'))}
 ${open?form('assign',`<label>Nick registrado <input name="nick" required maxlength="100" autocomplete="off"></label><label>Boletos <input type="number" inputmode="numeric" name="tickets" min="1" max="7" value="1" required></label>${submit('Añadir o cambiar')}`):''}
 ${r.participants?.length?`<ul class="raffle-room-list">${r.participants.map(x=>`<li><span><strong>${escapeText(x.nick)}</strong> · ${x.tickets}</span>${open?form('remove',`<input type="hidden" name="nick" value="${escapeText(x.nick)}">${submit('Quitar')}`):''}</li>`).join('')}</ul>`:''}
 </details>`:''}`;
 el.dataset.roomId=r.id;
}
async function loadRaffleRoom(el){
 if(!el||!el.isConnected||el.dataset.loading==='yes')return;
 const epoch=sessionEpoch;el.dataset.loading='yes';
 try{const r=await api.getRaffleRoom();if(el.isConnected&&epoch===sessionEpoch)paintRaffleRoom(el,r)}
 catch(e){if(el.isConnected&&epoch===sessionEpoch){el.innerHTML='<p role="status">No se pudo cargar la sala.</p><button type="button" class="textured-button" data-room-refresh>Reintentar</button>';}}
 finally{delete el.dataset.loading}
}
async function changeRaffleRoom(el,op,data,button){
 if(!el?.dataset.roomId||el.dataset.busy==='yes')return;
 el.dataset.busy='yes';button.disabled=true;
 try{
  await api.changeRaffleRoom({id:el.dataset.roomId,op,operationId:crypto.randomUUID(),...data});
  if(op==='self'&&data.tickets>0){location.href='/games/raffle-lobby/index.html';return}
  await loadRaffleRoom(el);
  const a=el.querySelector('[data-room-feedback]');if(a)a.textContent=op==='self'?(data.tickets?'Inscripción guardada.':'Boletos retirados.'):op==='assign'?'Boletos asignados.':op==='remove'?'Inscripción retirada.':'Estado de la sala actualizado.';
 }catch(e){const a=el.querySelector('[data-room-feedback]');if(a)a.textContent=raffleRoomErrors[e.code]??'No se pudo guardar. Vuelve a intentarlo.';}
 finally{delete el.dataset.busy;button.disabled=false}
}
document.addEventListener('submit',e=>{
 const f=e.target;if(!f.matches('[data-room-op]'))return;e.preventDefault();
 const b=e.submitter??f.querySelector('button'),data=new FormData(f),op=f.dataset.roomOp;
 const args={};if(['assign','self'].includes(op))args.tickets=Number(data.get('tickets'));if(['assign','remove'].includes(op))args.nick=String(data.get('nick'));
 void changeRaffleRoom(f.closest('[data-raffle-room]'),op,args,b);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-room-refresh],[data-room-withdraw],[data-room-enter]');if(!b)return;
 const el=b.closest('[data-raffle-room]');if(b.hasAttribute('data-room-enter'))location.href='/games/raffle-lobby/index.html';else if(b.hasAttribute('data-room-refresh'))void loadRaffleRoom(el);
 else void changeRaffleRoom(el,'self',{tickets:0},b);
});

const freshNews=()=>({items:[],current:null,next:null,canPublish:false,loading:false,error:null});
let newsState=freshNews(),newsReadEpoch=0,newsEditor=null;
const newsActions=()=>newsState.canPublish?'<button type="button" class="textured-button news-new" data-action="news-new" aria-haspopup="dialog">Nueva noticia</button>':'';
function newsView(){
 const {content,detail}=renderNews(location.hash,communityState.announcement,newsState);
 return shellView('news',content,{boardClass:'news-board',headerActions:detail?'':newsActions(),...(detail?{back:'news',backLabel:'Volver a Noticias'}:{})});
}
async function refreshNews({more=false}={}){
 const hash=location.hash,id=newsId(hash),detail=isPublishedNewsId(id);
 if(id&&!detail||more&&(!newsState.next||newsState.loading))return;
 const request=++newsReadEpoch,generation=sessionEpoch,cursor=more?newsState.next:null;
 const previousArticle=detail?[newsState.current,...newsState.items].find(item=>item?.id===id):null;
 const previousPermission=newsState.canPublish;
 newsState.loading=true;newsState.error=null;
 const valid=()=>request===newsReadEpoch&&generation===sessionEpoch&&location.hash===hash;
 try{
  const result=await api.getNews(detail?{id}:cursor?{after:cursor}:{});
  if(!valid())return;
  newsState.canPublish=result.canPublish===true;
  if(detail)newsState.current=result.item;
  else if(cursor){const existing=new Set(newsState.items.map(item=>item.id));newsState.items.push(...result.items.filter(item=>!existing.has(item.id)));newsState.next=result.next}
  else {newsState.items=result.items??[];newsState.next=result.next??null;}
 }catch(error){
  if(!valid())return;
  if(detail){newsState.current=null;newsState.items=newsState.items.filter(item=>item.id!==id);}
  if(error.code!=='session_changed'&&error.status!==404)newsState.error='No se han podido cargar las noticias nuevas.';
 }finally{
  if(valid()){
   newsState.loading=false;
   if(previousArticle&&previousArticle.version===newsState.current?.version&&previousArticle.id===newsState.current?.id&&previousPermission===newsState.canPublish&&!newsState.error)return;
   const focused=document.activeElement?.dataset?.newsId;
   const focusedAction=document.activeElement?.dataset?.action;
   const previousScroll=more?stage.querySelector('.content-scroll')?.scrollTop:0;
   paintStage();
   if(more&&previousScroll)stage.querySelector('.content-scroll').scrollTop=previousScroll;
   const title=stage.querySelector('.news-article h2');
   const links=[...stage.querySelectorAll('[data-news-id]')];
   if(title&&document.activeElement?.closest?.('.modal-card')==null){
    lastNewsId=title.dataset.newsTitle;title.focus({preventScroll:true});
   }else if(focused)links.find(link=>link.dataset.newsId===focused)?.focus({preventScroll:true});
   else if(more)(stage.querySelector('.news-more')??links[0])?.focus({preventScroll:true});
   else if(focusedAction==='news-new')stage.querySelector('.news-new')?.focus({preventScroll:true});
  }
 }
}
function openNewsEditor(edit=false){
 if(!newsState.canPublish)return;
 const id=newsId(location.hash),item=edit?[newsState.current,...newsState.items].find(row=>row?.id===id):null;
 if(edit&&!item)return;
 newsEditor=item?{...item}:{id:crypto.randomUUID(),title:'',body:'',version:null};
 newsEditor.imageSrc=newsImageUrl(item);
 openModal('news-editor');
 const form=overlay.querySelector('#news-editor');if(form)mountNewsWriting(form);
 form?.querySelector('input')?.focus();
}
function previewNews(){
 const form=overlay.querySelector('#news-editor');if(!form)return;
 const preview=form.querySelector('.news-editor-preview'),fields=form.querySelector('.news-editor-fields');
 const status=form.querySelector('.news-editor-status'),surface=form.querySelector('#news-writing-body');
 if(preview.hidden){
  if(!form.reportValidity())return;
  const blocks=readNewsWriting(surface),body=plainNewsDocument(blocks),src=newsEditor?.imageSrc;
  if(!normalizeNewsDocument(blocks)||(!body&&!src)){
   status.textContent='Añade una imagen o escribe el texto respetando el límite de caracteres.';surface.focus();return;
  }
  const title=preview.querySelector('h3');title.textContent=form.elements.title.value.trim();title.classList.toggle('sr-only',Boolean(src));
  preview.querySelector('.news-preview-copy').innerHTML=newsBodyMarkup(body,blocks);
  const img=preview.querySelector('img');img.hidden=!src;if(src)img.src=src;else img.removeAttribute('src');
 }
 status.textContent='';preview.hidden=!preview.hidden;fields.hidden=!preview.hidden;
 const button=form.querySelector('[data-action="news-preview"]');button.textContent=preview.hidden?'Vista previa':'Volver a editar';
}
function repaintNewsPhoto(form,draft){
 const selection=form.querySelector('.news-image-selection'),img=selection.querySelector('img');
 selection.hidden=!draft.imageSrc;
 if(draft.imageSrc)img.src=draft.imageSrc;else img.removeAttribute('src');
}
async function selectNewsPhoto(field){
 const form=field.form,draft=newsEditor,file=field.files?.[0];
 if(!form||!draft||!file)return;
 const generation=(draft.imageEpoch??0)+1;draft.imageEpoch=generation;draft.imageLoading=true;
 const status=form.querySelector('#news-image-status'),buttons=[...form.querySelectorAll('.news-publish,[data-action="news-preview"]')];
 buttons.forEach(el=>el.disabled=true);status.textContent='Preparando imagen…';
 const valid=()=>draft===newsEditor&&form.isConnected&&generation===draft.imageEpoch;
 try{
  const src=await makeNewsImage(file);
  if(!valid())return;
  draft.imageSrc=src;draft.image=src.split(',')[1];
  repaintNewsPhoto(form,draft);status.textContent='Imagen lista para publicar.';
 }catch(error){if(valid()){field.value='';status.textContent=error instanceof DOMException?'No se pudo abrir la imagen. Prueba con otro archivo.':error.message;}}
 finally{if(valid()){draft.imageLoading=false;buttons.forEach(el=>el.disabled=false);}}
}
function removeNewsPhoto(){
 const form=overlay.querySelector('#news-editor'),draft=newsEditor;if(!form||!draft||form.dataset.saving==='true')return;
 draft.imageEpoch=(draft.imageEpoch??0)+1;draft.imageLoading=false;draft.image=null;draft.imageSrc='';
 form.querySelector('#news-input-image').value='';
 form.querySelector('#news-image-status').textContent='Sin imagen.';
 form.querySelectorAll('.news-publish,[data-action="news-preview"]').forEach(el=>el.disabled=false);
 repaintNewsPhoto(form,draft);form.querySelector('#news-input-image').focus();
}
async function publishNews(form){
 if(!newsState.canPublish||!newsEditor||newsEditor.imageLoading||form.dataset.saving==='true')return;
 const draft=newsEditor,generation=sessionEpoch;
 const title=form.elements.title.value.trim(),surface=form.querySelector('#news-writing-body');
 const blocks=readNewsWriting(surface),body=plainNewsDocument(blocks),richBody=normalizeNewsDocument(blocks);
 const status=form.querySelector('.news-editor-status');
 if(!richBody){status.textContent=body.length>NEWS_BODY_LIMIT?'El texto supera el límite de '+NEWS_BODY_LIMIT+' caracteres.':'Hay demasiado formato. Simplifica el texto y vuelve a intentarlo.';return;}
 if(!title||(!body&&!draft.imageSrc)){status.textContent='Pon un título y añade una imagen o texto antes de publicar.';return;}
 const controls=[...form.querySelectorAll('input,textarea,button')];form.dataset.saving='true';surface.contentEditable='false';controls.forEach(el=>el.disabled=true);status.textContent='Guardando…';
 try{
  const {item}=await api.publishNews({id:draft.id,title,body,richBody,expectedVersion:draft.version,...(Object.hasOwn(draft,'image')?{image:draft.image}:{})});
  if(generation!==sessionEpoch)return;
  newsState.current=item;newsState.items=newsState.items.filter(row=>row.id!==item.id);
  if(modalKind==='news-editor'&&newsEditor===draft){
   delete form.dataset.saving;closeModal();const target='#news/'+item.id;if(location.hash===target)render();else location.hash=target;
  }else if(normalizeRoute(location.hash)==='news')void refreshNews();
 }catch(error){
  if(generation===sessionEpoch&&error.code==='admin_required'){newsState.canPublish=false;if(normalizeRoute(location.hash)==='news')paintStage();}
  if(generation===sessionEpoch&&form.isConnected)status.textContent=({invalid_news:'Revisa el título y añade una imagen o texto.',invalid_news_image:'No se pudo guardar esa imagen. Prueba con otro archivo.',news_changed:'Esta noticia ha cambiado. Cierra el editor y vuelve a abrirla para verla actualizada.',admin_required:'Esta cuenta ya no puede publicar noticias.'})[error.code]??'No se pudo confirmar. Reintenta sin cerrar el editor.';
 }finally{if(form.isConnected){delete form.dataset.saving;surface.contentEditable='true';controls.forEach(el=>el.disabled=false);}}
}
const views = {news:newsView,home:homeView,profile:profileView,users:usersView,inventory:inventoryView,games:gamesView,shop:shopView,raffles:rafflesView};

function closeMenu() {
  sessionOptions.hidden = true;
  menuToggle.setAttribute('aria-expanded','false');
}

let lastNewsId=null;
function render() {
  if(!session){homeNotices.setUser(null);stage.replaceChildren();if(sessionState.status!=='loading')showLogin();return}
  document.body.dataset.access='ready';
  const route = normalizeRoute(location.hash);
  stage.innerHTML = views[route]();mountPerrilandAccess();selectRaffleTab(selectedRaffleTab);
  stage.classList.toggle('show-home', route === 'home');
  document.querySelector('.news-trigger').setAttribute('aria-current',route==='news'?'page':'false');
  fitInteriorPanel();
  document.title = `${routeTitles[route]} | Perrisushi World`;
  closeMenu();
  stage.scrollTop = 0;
  const title=stage.querySelector('.news-article h2');
  const returning=route==='news'&&lastNewsId&&!title
    ? [...stage.querySelectorAll('[data-news-id]')].find(link=>link.dataset.newsId===lastNewsId) : null;
  (title??returning??stage).focus({preventScroll:!returning});
  lastNewsId=title?.dataset.newsTitle??null;
  if(route==='news')void refreshNews();
  else void loadCurrentRoute(route);
  homeNotices.setUser(session.nick);
  if(route==='home')homeNotices.enterHome();
}

function navigate(route) {
  const safe = normalizeRoute('#'+route);
  if(safe==='raffles')selectedRaffleTab='buy';
  if (location.hash === '#' + safe) render();
  else location.hash = safe;
}

const gameRoutes={PerriDuelos:'/perriduelos-app/index.html',PerriPet:'/perripet-app/index.html',PerriCasillas:'/perricasillas',PerriRPG:'/games/original/perrirpg-remake/index.html',PerriLand:'/games/perriland/index.html'};
const economicOperations=new Map();let economicReceipt=null;
function gameMarkup(name,pending=false){return `<div class="modal-head"><h2 id="modal-title">${escapeText(name==='PerriLand'?'PERRILAND':name)}</h2><div class="game-window-actions"><button type="button" data-action="game-fullscreen" aria-label="Pantalla completa" aria-pressed="false">⛶</button><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div></div>${pending?'<div class="game-opening" role="status">Abriendo juego…</div>':`<iframe class="original-game" src="${gameRoutes[name]}" title="${escapeText(name)}" sandbox="allow-scripts allow-same-origin${name==='PerriLand'?' allow-popups allow-popups-to-escape-sandbox':''}" allow="autoplay; fullscreen"></iframe>`}<p class="game-rotate-hint" role="status">Gira el móvil para jugar en horizontal.</p>`}
function containerStorageKey(id){return 'pw2:container:'+session?.nick+':'+id}
function storedContainer(id){
 try{const raw=sessionStorage.getItem(containerStorageKey(id));if(!raw)return null;
  const value=raw.startsWith('{')?JSON.parse(raw):{id:raw,phase:'unknown'};
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.id??'')&&['unknown','retry','blocked'].includes(value.phase)?value:null;
 }catch{return null}
}
function pendingContainer(id){const value=storedContainer(id);return value?.phase==='unknown'?value.id:null}
function storeContainer(id,op){try{if(['unknown','retry','blocked'].includes(op.phase))sessionStorage.setItem(containerStorageKey(id),JSON.stringify({id:op.id,phase:op.phase}));else sessionStorage.removeItem(containerStorageKey(id))}catch{}}
function containerArt(id,opened=false){
 if(id==='perri_cofres')return '/assets/perricofre1-'+(opened?'abierto':'cerrado')+'.png';
 if(id==='perri_cofres_minijuego')return '/assets/perricofres-minijuego-'+(opened?'abierto':'cerrado')+'.png';
 return itemDetails(id).image;
}
function inventoryItemMarkup(id){
 const item=itemDetails(id),quantity=dataState.inventory.inventory?.[id]??0,op=containerOperations.get(id)??(storedContainer(id)?.phase==='blocked'?{phase:'blocked',error:'No se pudo recuperar esta apertura. Revisa tu historial.'}:null),rewards=op?.result?.rewards;
 const chestType=id==='perri_cofres'?'perriCofres':id==='perri_cofres_minijuego'?'perriCofresMinijuego':null;
 const expiry=chestType?dataState.inventory.chestNextExpiry?.[chestType]:null;
 const expiryText=expiry&&Number.isFinite(Date.parse(expiry))?new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeStyle:'short'}).format(new Date(expiry)):null;
 const canOpen=openableContainers.includes(id)&&(quantity>0||pendingContainer(id))&&op?.phase!=='blocked';
 return `<div class="modal-head"><h2 id="modal-title">${escapeText(rewards?'Recompensas obtenidas':item.name)}</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div>
 <div class="item-detail ${openableContainers.includes(id)?'container-detail':''}"><img src="${escapeText(openableContainers.includes(id)?containerArt(id,Boolean(rewards)):item.image)}" alt="${escapeText(item.name)}"/>
 ${rewards?`<p class="reward-confirmation">${escapeText(item.name)}</p><ul class="container-rewards">${rewards.map(reward=>{
  const key=String(reward.kind==='rpgItem'?'cajitaArmas':reward.kind??'').replace(/[A-Z]/g,c=>'_'+c.toLowerCase()),image=reward.kind==='logo'?ASSETS+'logo-'+logoId(reward.logoId)+'.webp':itemDetails(key).image;
  return `<li><img src="${escapeText(image)}" alt=""/><div><strong>${escapeText(reward.label)}</strong>${reward.kind==='rpgItem'?'<small>Guardado en el inventario de PerriRPG</small>':''}</div></li>`;
 }).join('')}</ul>${quantity>0?`<button type="button" class="textured-button container-open" data-next-container="${id}">Abrir otro</button>`:''}`:`<p class="item-quantity">Cantidad: <strong>${escapeText(quantity)}</strong></p>${expiryText?`<p>Próximo cofre que caduca: <strong>${escapeText(expiryText)}</strong></p>`:''}${item.description?'<p>'+escapeText(item.description)+'</p>':''}${canOpen?`${pendingContainer(id)?'<p class="container-consumption">Consulta el resultado de tu apertura anterior.</p>':''}<button type="button" class="textured-button container-open" data-open-container="${id}" ${op?.busy?'disabled aria-busy="true"':''}>${op?.busy?op.phase==='unknown'?'Consultando…':'Abriendo…':pendingContainer(id)?'Consultar apertura':'Abrir'}</button>`:''}`}
 <p class="container-status" role="status">${escapeText(op?.error??'')}</p></div>`;
}
function ensureChestArt(card,id){
 const fallback=id==='perri_cofres'?'objeto-perricofre.png':id==='perri_cofres_minijuego'?'objeto-cofre-minijuego.webp':null;
 const img=fallback&&card?.querySelector('.item-detail > img');
 if(!img)return;
 const useFallback=()=>{img.src=ASSETS+fallback};
 if(img.complete&&!img.naturalWidth)useFallback();
 else img.addEventListener('error',useFallback,{once:true});
}
function paintContainer(id){
 if(modalKind!=='item:'+id||overlay.hidden)return;
 const card=overlay.querySelector('.modal-card');card.innerHTML=inventoryItemMarkup(id);card.scrollTop=0;ensureChestArt(card,id);
 card.querySelector('.modal-close')?.focus({preventScroll:true});
}
async function confirmContainer(id,op,result,generation){
 if(generation!==sessionEpoch)return;
 op.result={rewards:result.rewards};op.phase='complete';op.busy=false;op.error='';storeContainer(id,op);
 api.invalidate(['inventory','profile','cosmetics','history','notifications','users']);await loadCurrentRoute(normalizeRoute(location.hash));
 try{const profile=await loadProfileData();if(generation!==sessionEpoch)return;setAuthenticatedProfile({authenticated:true,displayName:session.nick,avatarId:profile.profile?.selectedLogoAssetId})}catch{}
 if(generation===sessionEpoch)paintContainer(id);
}
async function recoverContainer(id,op,generation){
 op.phase='unknown';op.busy=true;storeContainer(id,op);paintContainer(id);
 try{
  const result=await api.getContainerOpening(id,op.id);if(generation!==sessionEpoch)return;
  if(result.status==='complete'){await confirmContainer(id,op,result,generation);return}
  if(result.status!=='not_found')throw Error('Invalid opening status');
  // Conservar el UUID para un reintento: una petición retrasada no puede cobrar dos veces.
  op.phase='retry';op.error='No se pudo completar la apertura. Puedes intentarlo de nuevo.';
 }catch(error){if(generation!==sessionEpoch)return;
  if(error.code==='operation_conflict'){op.phase='blocked';op.error='No se pudo recuperar esta apertura. Revisa tu historial.'}
  else{errorState(error);op.error='No se pudo comprobar el resultado. Consulta la apertura antes de volver a abrir.'}
 }
 if(generation!==sessionEpoch)return;op.busy=false;storeContainer(id,op);paintContainer(id);
}
async function openInventoryContainer(id,button){
 if(!session||!openableContainers.includes(id)||containerOperations.get(id)?.busy)return;
 const generation=sessionEpoch,saved=storedContainer(id),previous=containerOperations.get(id);
 const op=previous??{id:saved?.id,phase:saved?.phase};containerOperations.set(id,op);
 if(saved?.phase==='unknown'||op.phase==='unknown'){op.id=saved?.id??op.id;await recoverContainer(id,op,generation);return}
 if(op.phase==='blocked')return;
 op.id=saved?.id??(op.phase==='retry'?op.id:null)??crypto.randomUUID();op.phase='opening';op.busy=true;op.error='';
 // Guardar como indeterminado antes de enviar; una recarga solo consulta este UUID.
 storeContainer(id,{id:op.id,phase:'unknown'});button.disabled=true;button.textContent='Abriendo…';button.setAttribute('aria-busy','true');
 try{const result=await api.openContainer(id,op.id);if(generation!==sessionEpoch)return;await confirmContainer(id,op,result,generation)}
 catch(error){if(generation!==sessionEpoch)return;
  if(error.status>=400&&error.status<500&&error.status!==408&&error.code!=='operation_conflict'){
   op.busy=false;op.phase='rejected';storeContainer(id,op);errorState(error);op.error=message({error:error.code});paintContainer(id);
  }else await recoverContainer(id,op,generation);
 }
}
const profileDialogKinds=['history','notification-history','album'];
function profileDialogHead(title,icon){
 return `<div class="modal-head"><span class="profile-dialog-icon" aria-hidden="true">${profileIcon(icon)}</span><h2 id="modal-title">${title}</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div>`;
}
function profileHistoryEntry(item){
 const title=escapeText(item.title??item.game??'Actividad');
 const message=item.message??item.result, details=item.details, date=notificationDate(item.created_at);
 return `<article class="profile-history-entry"><div class="profile-history-top"><h3>${title}</h3>${date?`<time datetime="${escapeText(item.created_at)}">${escapeText(date)}</time>`:''}</div>${message?`<p>${escapeText(message)}</p>`:''}${details?`<p class="profile-history-detail">${escapeText(details)}</p>`:''}</article>`;
}

function modalMarkup(type) {
  if(type==='news-editor'&&newsEditor&&newsState.canPublish)return newsEditorMarkup(newsEditor);
  if(type==='community-notice')return `<div class="modal-head"><h2 id="modal-title">Aviso de la comunidad</h2><button type="button" class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button></div><p>${escapeText(communityState.announcement)}</p>`;
  if(type.startsWith('admin:'))return adminTools.markup();
  if(type.startsWith('item:'))return inventoryItemMarkup(type.slice(5));
  if(type.startsWith('game-help:')){
    const name=type.slice(10);return `<div class="modal-head"><h2 id="modal-title">${escapeText(name)}</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p class="modal-intro">${escapeText(gameDescriptions[name])}</p>`;
  }
  if(type==='game-unavailable')return `<div class="modal-head"><h2 id="modal-title">Minijuegos</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p>El servicio de minijuegos no está disponible. Vuelve a intentarlo más tarde.</p>`;

  if(type.startsWith('game:'))return gameMarkup(type.slice(5));
  if(type==='receipt')return `<div class="modal-head"><h2 id="modal-title">Operación completada</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div>${economicReceipt?.redeemed?`<p>${escapeText(economicReceipt.redeemed.game)}</p><code>${escapeText(economicReceipt.redeemed.key)}</code>`:economicReceipt?.fragmentTicket?`<p>Has unido 3 fragmentos y conseguido 1 boleto extra.</p><p>Fragmentos restantes: ${escapeText(economicReceipt.fragments)}.</p>`:`<p>Boletos: ${escapeText(economicReceipt?.tickets)} · PC: ${escapeText(economicReceipt?.pc)}</p>`}`;

  if(type==='notifications'||type==='notification-history'){
    const state=remoteStates[type]??{status:'loading'},unread=type==='notifications';
    return `${unread?'<div class="modal-head"><h2 id="modal-title">Notificaciones nuevas</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div>':profileDialogHead('Historial de notificaciones','notifications')}${state.status==='ready'?`<div class="notification-list" role="region" aria-label="Listado de notificaciones" tabindex="-1">${(state.items??[]).map(item=>notificationCard(item,unread)).join('')||`<p class="notification-empty">${unread?'No tienes notificaciones nuevas.':'Todavía no hay notificaciones revisadas.'}</p>`}${pager(state.nextCursor,type)}</div>`:stateNotice(state)}${unread?'<p class="notification-status" role="status"></p>':''}`;
  }
  if(type==='history'){
    const state=remoteStates[type]??{status:'loading'};
    return `${profileDialogHead('Historial','history')}${state.status==='ready'?`<div class="profile-history-list">${(state.items??[]).map(profileHistoryEntry).join('')||'<p class="profile-dialog-empty">Todavía no hay movimientos.</p>'}${pager(state.nextCursor,type)}</div>`:stateNotice(state)}`;
  }
  if(type==='album'&&(!profileState.cosmetics&&profileState.cosmeticsEnabled!==false))return `${profileDialogHead('Perrilogos','album')}<p role="status">${profileState.cosmeticsError?'No se pudieron cargar. Cierra y vuelve a abrir para reintentar.':'Cargando…'}</p>`;
  if(type==='album'&&profileState.cosmetics?.enabled)return `${profileDialogHead('Perrilogos','album')}${renderCosmeticCollection(profileState.cosmetics,cosmeticTab,cosmeticDraft)}`;
  if(type==='album'){
    const s=profileState,logos=s.logos??[],owned=s.profile?.ownedLogoIds??[];
    return `<div class="modal-head"><h2 id="modal-title">Álbum de Perrilogos</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><div class="album-selected">${avatarMarkup(selectedAvatar)}</div>${s.status!=='ready'?stateNotice(s):`<p class="album-note">Selecciona uno de tus Perrilogos encontrados.</p><div class="album-tabs" role="group" aria-label="Colección"><button type="button" data-live-album="found" aria-pressed="true">Encontrados</button><button type="button" data-live-album="unknown" aria-pressed="false">Desconocidos</button></div><div class="album-grid">${logos.map(l=>`<button type="button" ${owned.includes(l.id)&&l.assetId?'':'disabled'} data-avatar-id="${escapeText(l.id)}" data-owned="${owned.includes(l.id)}" ${owned.includes(l.id)?'':'hidden'}><img src="${ASSETS}logo-${logoId(l.assetId??l.id)}.webp" alt=""/><span>${escapeText(l.name)}</span></button>`).join('')}</div>`}`;
  }
  if (type === 'assistance') return `<div class="modal-head"><h2 id="modal-title">Asistencia</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><div class="support-content"><h3>¿Necesitas ayuda con PerriWeb?</h3><p>Si tienes problemas con tu cuenta, inventario, minijuegos, participaciones o cualquier otra función de la web, puedes contactar con nuestro servicio de asistencia.</p><div class="support-contact"><p>Correo oficial:</p><p class="support-email">perriwebasistencia@gmail.com</p></div><a class="support-link textured-button" href="mailto:perriwebasistencia@gmail.com">Enviar correo</a><p class="support-privacy"><a href="/privacidad" target="_blank" rel="noopener">Política de Privacidad</a></p></div>`;
  if(type==='logout'&&session&&logoutError)return `<div class="modal-head"><h2 id="modal-title">Cerrar sesión</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p role="status">${escapeText(message({error:logoutError}))} Tu sesión sigue abierta. Vuelve a intentarlo.</p><button type="button" class="textured-button modal-primary" data-action="logout">Reintentar cierre de sesión</button>`;
  if (type === 'logout') return `<div class="modal-head"><h2 id="modal-title">Cerrar sesión</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p class="modal-intro">No hay sesión iniciada.</p>`;
  if (type === 'music-error') return `<div class="modal-head"><h2 id="modal-title">Música</h2><button data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p class="modal-intro">El navegador no pudo reproducir la música. Comprueba el sonido y vuelve a intentarlo.</p>`;
  if(type==='google-error')return `<div class="modal-head"><h2 id="modal-title">Acceso con Google</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p role="status">${escapeText(googleErrorNotice())}</p>`;
  if(type==='link-google')return `<div class="modal-head"><h2 id="modal-title">Vincular Google</h2><button type="button" data-action="close-modal" class="modal-close" aria-label="Cerrar">×</button></div><p>Confirma la contraseña de ${escapeText(session.nick)} para vincular tu cuenta de Google.</p><form id="google-link"><div class="login-fields"><label>Contraseña actual<input type="password" name="password" required maxlength="1024" autocomplete="current-password" /></label></div><button type="submit" class="textured-button modal-primary">Continuar con Google</button><p id="google-link-status" role="status"></p></form>`;
  return accessMarkup();
}

function openModal(type,{pending=false,immersive=false}={}) {
  notificationModalEpoch++;notificationObserver?.disconnect();clearTimeout(notificationReadTimer);
  if(!session)type='auth';
  modalKind=type;
  if(type==='album'&&session&&(!profileState.cosmetics||profileState.cosmeticsError))void loadProfileData().catch(()=>{});
  lastFocus = sessionOptions.contains(document.activeElement) ? menuToggle : document.activeElement;
  closeMenu();
  overlay.innerHTML = `${type==='auth'?'':'<div class="modal-backdrop" data-action="close-modal"></div>'}<section class="modal-card ${profileDialogKinds.includes(type)?'profile-dialog profile-dialog--'+type+' ':''}${type === 'news-editor'?'news-editor-modal':type === 'album' ? 'album-card' : type.startsWith('game:') ? ('game-card'+(type==='game:PerriPet'?' game-card--perripet':'')) : type.startsWith('item:')?'info-card inventory-item-card':type.startsWith('game-help:')?'info-card':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">${pending&&type.startsWith('game:')?gameMarkup(type.slice(5),true):modalMarkup(type)}</section>`;
  if(type.startsWith('item:'))ensureChestArt(overlay.querySelector('.inventory-item-card'),type.slice(5));
  overlay.hidden = false;
  [...document.querySelector('#app').children].forEach(el => { if (el !== overlay) el.inert = true; });
  document.body.style.overflow = 'hidden';
  overlay.querySelector('input,.modal-close')?.focus();
  if(type.startsWith('game:'))gameWindow.open(overlay.querySelector('.game-card'),{immersive,unscaled:type==='game:PerriLand'});
}
function closeModal() {
  if(!session)return;
  if (overlay.hidden) return;
  if(modalKind==='news-editor'){
   if(overlay.querySelector('#news-editor[data-saving=true]'))return;
   newsEditor=null;
  }
  if(modalKind?.startsWith('game:')){
   const card=overlay.querySelector('.game-card'),mobile=gameWindow.isMobile();gameLaunchEpoch++;openingGame=false;api.invalidate(['inventory','profile','cosmetics','history','notifications','users']);gameBootstrap=null;
   stage.querySelectorAll('[data-game][aria-busy="true"]').forEach(el=>{el.disabled=false;el.removeAttribute('aria-busy')});
   void gameWindow.close().then(()=>{if(overlay.querySelector('.game-card')!==card)return;finishCloseModal();if(mobile&&session&&normalizeRoute(location.hash)!=='games')navigate('games')});return;
  }
  finishCloseModal();
}
function finishCloseModal(){
  notificationModalEpoch++;notificationObserver?.disconnect();clearTimeout(notificationReadTimer);
  const returnAction=profileDialogKinds.includes(modalKind)?modalKind:'';
  overlay.hidden=true;overlay.replaceChildren();
  modalKind=null;
  [...document.querySelector('#app').children].forEach(el => { if (el !== overlay) el.inert = false; });
  document.body.style.overflow = '';
  if (lastFocus?.isConnected) lastFocus.focus();
  else if(returnAction)stage.querySelector('.profile-dossier [data-action="'+returnAction+'"]')?.focus();
}

document.querySelector('.skip-link').addEventListener('click', e => {
  e.preventDefault();
  stage.focus();
});

menuToggle.addEventListener('click', () => {
  sessionOptions.hidden = !sessionOptions.hidden;
  menuToggle.setAttribute('aria-expanded',String(!sessionOptions.hidden));
});
document.addEventListener('click', e => {
  const store=e.target.closest('[data-store-tab],[data-store-category]');if(store){selectStoreItem(store.hasAttribute('data-store-tab')?'tab':'category',store.dataset.storeTab??store.dataset.storeCategory,true);return}
  const raffleTab=e.target.closest('[data-raffle-tab]');if(raffleTab){selectRaffleTab(raffleTab.dataset.raffleTab);return}
  const help=e.target.closest('[data-game-help]')?.dataset.gameHelp;if(help&&Object.hasOwn(gameDescriptions,help)){openModal('game-help:'+help);return}
  const game=e.target.closest('[data-game]')?.dataset.game;if(game&&Object.hasOwn(gameRoutes,game)){void launchOriginalGame(game);return}
  const economic=e.target.closest('[data-economy]');if(economic&&!economic.disabled){void runEconomicOperation(economic.dataset.economy,economic);return}
  const avatar=e.target.closest('[data-avatar-id]');if(avatar&&!avatar.disabled){void savePersonalChange('avatar',avatar.dataset.avatarId,avatar);return}
  const liveAlbum=e.target.closest('[data-live-album]')?.dataset.liveAlbum;
  if(liveAlbum){overlay.querySelectorAll('[data-owned]').forEach(el=>el.hidden=el.dataset.owned!==String(liveAlbum==='found'));overlay.querySelectorAll('[data-live-album]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.liveAlbum===liveAlbum)));return}
  const nextOpening=e.target.closest('[data-next-container]');if(nextOpening){const id=nextOpening.dataset.nextContainer;if(containerOperations.get(id)?.busy)return;containerOperations.delete(id);void openInventoryContainer(id,nextOpening);return}
  const opening=e.target.closest('[data-open-container]');if(opening){void openInventoryContainer(opening.dataset.openContainer,opening);return}
  const item=e.target.closest('[data-live-item]')?.dataset.liveItem;
  if(item&&(Object.hasOwn(dataState.inventory.inventory??{},item)||openableContainers.includes(item)&&pendingContainer(item))){if(containerOperations.get(item)?.result)containerOperations.delete(item);openModal('item:'+item);return}
  const next=e.target.closest('[data-live-next]');
  if(next){void loadMore(next.dataset.liveNext,next.dataset.cursor,next);return}
  const action = e.target.closest('[data-action]')?.dataset.action;
  const route = e.target.closest('[data-route]')?.dataset.route;
  if (route) { closeModal(); navigate(route); return; }
  if(action==='google-status'){void refreshGoogleStatus(e.target.closest('button'));return}
  if(action==='google-login'){void beginGoogle(e.target.closest('button'));return}
  if(action==='news-new'||action==='news-edit'){openNewsEditor(action==='news-edit');return}
  if(action==='news-image-remove'){removeNewsPhoto();return}
  if(action==='news-preview'){previewNews();return}
  if(action==='news-more'){void refreshNews({more:true});return}
  if(action==='community-notice'){openModal('community-notice');return}
  if(action==='link-google'){openModal('link-google');return}
  if(action==='google-cancel'){void cancelGoogleRegistration(e.target.closest('button'));return}
  if (action === 'auth') openModal('auth');
  else if (action === 'history') void openRemoteModal('history');
  else if (action === 'album') openModal('album');
  else if (action === 'music') { closeMenu(); void toggleMusic(); }
  else if (action === 'assistance') openModal('assistance');
  else if (action === 'logout') void logoutAccount();
  else if (action === 'notifications') void openRemoteModal('notifications');
  else if (action === 'notification-history') void openRemoteModal('notification-history');
  else if (action === 'retry-notifications') {const status=overlay.querySelector('.notification-status');if(status)status.replaceChildren();observeNotificationCards()}
  else if (action === 'game-fullscreen') void gameWindow.toggle();
  else if (action === 'close-modal') closeModal();
  else if (!e.target.closest('#session-options,.nav-toggle')) closeMenu();
});
document.addEventListener('keydown', e => {
  const store=e.target.closest('[data-store-tab],[data-store-category]');if(store&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const group=store.hasAttribute('data-store-tab')?'tab':'category',tabs=[...store.parentElement.querySelectorAll('[role=tab]')],current=tabs.indexOf(store),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(current+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;selectStoreItem(group,tabs[next].dataset.storeTab??tabs[next].dataset.storeCategory,true);return}
  const raffleTab=e.target.closest('[data-raffle-tab]');if(raffleTab&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();selectRaffleTab(e.key==='Home'?'buy':e.key==='End'?'room':raffleTab.dataset.raffleTab==='buy'?'room':'buy',true);return}
  if (e.key === 'Escape') {if(modalKind?.startsWith('game:')&&(gameWindow.isFullscreen()||gameWindow.recentlyExited())){if(gameWindow.isFullscreen())void gameWindow.toggle();return}if(!overlay.hidden) closeModal();else if (!sessionOptions.hidden) { closeMenu(); menuToggle.focus(); }}
  if (e.key === 'Tab' && !overlay.hidden) {
    const focusables = [...overlay.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[contenteditable=true],a[href],.notification-list[tabindex="0"]')].filter(el => el.getClientRects().length&&!el.closest('[hidden]'));
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length-1];
    if (e.shiftKey && document.activeElement === first) {e.preventDefault();last.focus();}
    else if (!e.shiftKey && document.activeElement === last) {e.preventDefault();first.focus();}
  }
});
window.addEventListener('hashchange',render);
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==overlay.querySelector('.original-game')?.contentWindow)return;if(event.data?.type==='perripet-iniciado'&&overlay.querySelector('.game-card--perripet')){overlay.querySelector('.game-card--perripet').classList.add('perripet-iniciado');return}if(event.data?.type==='pw2-toggle-music'){void toggleMusic();return}if(['perriduelos-exit','perripet-exit'].includes(event.data?.type)){closeModal();return}if(event.data?.type==='pw2-game-context-request'&&gameBootstrap&&typeof event.data.id==='string')event.source.postMessage({type:'pw2-game-context',id:event.data.id,context:gameBootstrap},location.origin);if(event.data?.type==='pw2-game-updated')api.invalidate(['inventory','profile','cosmetics','history','notifications','users']);if(event.data?.type==='pw2-session-expired')errorState({code:'session_expired'})});
window.addEventListener('pageshow',event=>{if(event.persisted)void initializeGoogleAccess()});
renderMusicOption();
overlay.innerHTML='<section class="modal-card" role="status">Comprobando sesión…</section>';overlay.hidden=false;
void initializeGoogleAccess();

function showLogin(error){
 document.body.dataset.access='locked';stage.replaceChildren();closeMenu();openModal('auth');
 const status=overlay.querySelector('#login-status');status.textContent=error?message({error}):sessionState.status==='error'?message(sessionState):googleErrorNotice();
 document.title='Entrar | Perrisushi World';
}
function paintStage(){if(!session){if(sessionState.status!=='loading')showLogin();return}stage.innerHTML=views[normalizeRoute(location.hash)]();mountPerrilandAccess();selectRaffleTab(selectedRaffleTab);fitInteriorPanel()}
function resetPrivateState(){
  homeNotices.setUser(null);
  newsReadEpoch++;newsState=freshNews();newsEditor=null;
  notificationCenter.stop();notificationObserver?.disconnect();clearTimeout(notificationReadTimer);notificationModalEpoch++;
  containerOperations.clear();
  gameLaunchEpoch++;openingGame=false;void gameWindow.close();
  communityState={enabled:false};selectedRaffleTab='buy';shopSelection.tab='cosmetics';shopSelection.category='backgrounds';
  adminTools.reset();communityState={enabled:false};communityLastCheck=0;session=null;gameBootstrap=null;sessionEpoch++;routeEpoch++;api.clearCache();profileState={status:'signedOut'};cosmeticDraft=null;cosmeticTab='logo';economicOperations.clear();economicReceipt=null;
  for(const kind of ['users','inventory','shop','raffles'])setPageData(kind,{status:'signedOut'});
  for(const kind of Object.keys(remoteStates))delete remoteStates[kind];
  setAuthenticatedProfile(null);
  document.body.dataset.access='locked';stage.replaceChildren();
  modalKind=null;overlay.innerHTML='<section class="modal-card" role="status">Comprobando sesión…</section>';overlay.hidden=false;
}
function errorState(error){
  if(['session_expired','account_banned','account_suspended','account_inactive'].includes(error.code)){
    resetPrivateState();sessionState={status:'signedOut'};syncIdentity();paintStage();
    showLogin(error.code);
  }
  return {status:'error',error:error.code};
}
function syncIdentity(){const el=document.querySelector('.identity-chip strong');el.textContent=session?session.nick.slice(0,16):sessionState.status==='error'?'Sin conexión':'Sin sesión';el.title=session?.nick??message(sessionState)}
function syncShopSnapshot(){
 const catalog=api.peek('store')??dataState.shop.catalog,profile={...api.peek('profile'),...profileState},cosmetics=api.peek('cosmetics')??profileState.cosmetics;
 if(catalog)setPageData('shop',{...dataState.shop,status:'ready',catalog,balances:profile.balances,ownedLogoIds:profile.profile?.ownedLogoIds??[],cosmetics});
}
function applyInventorySnapshot(value){
 if(!value?.inventory)return;
 setPageData('inventory',{status:'ready',...value});
 const row=value.inventory;profileState={...profileState,balances:{...profileState.balances,pc:row.pc,gemas:row.polvo_gema,monedas:row.monedas}};
 syncShopSnapshot();
}
let inventoryRead=null;
function loadInventoryData(){
 const key=sessionEpoch+':'+api.getCacheEpoch('inventory');
 if(inventoryRead?.key===key)return inventoryRead.promise;
 const promise=readInventoryData();inventoryRead={key,promise};void promise.finally(()=>{if(inventoryRead?.promise===promise)inventoryRead=null}).catch(()=>{});return promise;
}
async function readInventoryData(){
 const generation=sessionEpoch;
 if(!api.peek('inventory')){try{await loadProfileData()}catch{}}
 const result=await api.getInventory();if(generation!==sessionEpoch)return result;
 try{
  const chests=await api.getInventoryChests();
  if(generation!==sessionEpoch)return result;
  if(chests?.counts&&result.inventory){
   result.inventory={...result.inventory,perri_cofres:chests.counts.perriCofres,perri_cofres_minijuego:chests.counts.perriCofresMinijuego};
   result.chestNextExpiry=chests.nextExpiry??{};
  }
 }catch(error){if(['session_expired','account_banned','account_suspended'].includes(error.code))throw error}
 applyInventorySnapshot(result);
 if(normalizeRoute(location.hash)==='inventory')paintStage();return result;
}
function refreshProfilePresentation(){
 if(!session)return;
 setAuthenticatedProfile({authenticated:true,displayName:session.nick,avatarId:profileState.profile?.selectedLogoAssetId??profileState.profile?.selectedLogoId?.replace(/^logo-/,'')});
 if(normalizeRoute(location.hash)==='profile')paintStage();
 syncShopSnapshot();if(normalizeRoute(location.hash)==='shop'&&dataState.shop.status==='ready')paintStage();
 if(modalKind==='album')paintRemote('album');
}
let profileRead=null;
function loadProfileData(){
 const key=sessionEpoch+':'+api.getCacheEpoch('profile','cosmetics');
 if(profileRead?.key===key)return profileRead.promise;
 const promise=readProfileData();profileRead={key,promise};
 void promise.finally(()=>{if(profileRead?.promise===promise)profileRead=null}).catch(()=>{});return promise;
}
async function readProfileData(){
 const generation=sessionEpoch;
 // Empezar las dos lecturas independientes juntas; nunca dejar un rechazo sin observar.
 const composition=measuredLoad('cosmetics',()=>api.getCosmetics()).then(data=>({data}),error=>({error}));
 const result=await measuredLoad('profile',()=>api.getProfile());
 if(generation!==sessionEpoch)return result;
 profileState={...profileState,status:'ready',...result};applyInventorySnapshot(api.peek('inventory'));refreshProfilePresentation();
 if(result.cosmeticsEnabled){
  void composition.then(({data:cosmetics,error})=>{
   if(generation!==sessionEpoch)return;if(error)throw error;
   if(profileState.cosmetics===cosmetics)return;profileState={...profileState,cosmetics,cosmeticsError:false};refreshProfilePresentation();
  }).catch(error=>{if(generation===sessionEpoch&&error.code!=='session_changed'){profileState={...profileState,cosmeticsError:true};if(modalKind==='album')paintRemote('album')}});
 }
 return {...result,...(profileState.cosmetics?{cosmetics:profileState.cosmetics}:{})};
}
async function loadGoogleLink(){
 if(!session||!googleConfig.enabled||normalizeRoute(location.hash)!=='profile')return;
 const generation=sessionEpoch;
 try{const result=await measuredLoad('google-status',()=>api.googleStatus());if(generation!==sessionEpoch)return;googleLinked=result.linked===true;if(normalizeRoute(location.hash)==='profile')paintStage()}catch{}
}
async function bootstrapSession(authenticated=null){
 resetPrivateState();const generation=sessionEpoch;sessionState={status:'loading'};profileState={status:'loading'};
 try{
  await startAuthenticatedUI({authenticated,getSession:()=>api.getSession(),onSession:result=>{
   if(generation!==sessionEpoch)return false;
   session=result.authenticated?result:null;sessionState={status:session?'ready':'signedOut'};
   if(!session){profileState={status:'signedOut'};if(['login','linked'].includes(googleNotice))googleNotice='google_session_missing';syncIdentity();render();return false}
   googlePending=null;return true;
  },show:()=>{syncIdentity();closeModal();document.body.dataset.access='ready';setAuthenticatedProfile({authenticated:true,displayName:session.nick});render()},tasks:{
   profile:()=>loadProfileData(),inventory:()=>loadInventoryData(),admin:async()=>{await adminTools.recognize();if(generation!==sessionEpoch)return;const header=stage.querySelector('.content-header');if(header&&!header.querySelector('.admin-entry'))header.insertAdjacentHTML('beforeend',adminTools.entry(normalizeRoute(location.hash)))},
   community:()=>refreshCommunity(true),notifications:()=>{if(generation===sessionEpoch)notificationCenter.start()}
  },onError:(error,name)=>{if(generation!==sessionEpoch||error.code==='session_changed')return;if(name==='profile'){profileState={...profileState,...errorState(error)};refreshProfilePresentation()}}});
 }catch(error){if(generation!==sessionEpoch)return;sessionState=errorState(error);profileState=sessionState;syncIdentity();render()}
}
let sessionRecovery=null;
function recoverSessionConnection(){
 if(document.visibilityState!=='visible'||logoutPending||sessionRecovery||sessionState.status!=='error'||!['network_error','timeout','backend_unavailable','backend_not_configured','moderation_unavailable','request_failed','invalid_server_response'].includes(sessionState.error))return;
 sessionRecovery=bootstrapSession().finally(()=>{sessionRecovery=null});
}
window.addEventListener('online',recoverSessionConnection);
window.addEventListener('focus',recoverSessionConnection);
document.addEventListener('visibilitychange',recoverSessionConnection);

async function loadCurrentRoute(route){
 const sequence=++routeEpoch,generation=sessionEpoch;
 if(!['profile','users','inventory','shop','raffles'].includes(route))return;
 if(!session){if(route!=='profile')setPageData(route,sessionState.status!=='ready'?sessionState:{status:'signedOut'});paintStage();return}
 if(route==='inventory')applyInventorySnapshot(api.peek('inventory'));
 if(route==='shop')syncShopSnapshot();
 if(route!=='profile'&&dataState[route].status!=='ready')setPageData(route,{status:'loading'});paintStage();
 if(route==='profile')void loadGoogleLink();
 try{
  const result=route==='profile'?await loadProfileData():route==='users'?await api.listUsers():route==='inventory'?await loadInventoryData():route==='shop'?await Promise.all([api.getStore(),loadProfileData()]):await Promise.all([api.listRaffles(),api.getRaffleEvents()]);
  if(sequence!==routeEpoch||generation!==sessionEpoch)return;
  if(route==='profile'){setAuthenticatedProfile({authenticated:true,displayName:session.nick,avatarId:result.profile?.selectedLogoAssetId??result.profile?.selectedLogoId})}
  else {setPageData(route,{status:'ready',...(route==='shop'?{catalog:result[0],balances:result[1].balances,ownedLogoIds:result[1].profile?.ownedLogoIds??[],cosmetics:profileState.cosmetics}:route==='raffles'?{raffles:result[0],events:result[1]}:result)});}
 }catch(error){if(sequence!==routeEpoch||generation!==sessionEpoch)return;if(error.code==='session_changed')return;const state=errorState(error);if(route==='profile'){if(profileState.status!=='ready')profileState=state}else if(session&&dataState[route].status!=='ready')setPageData(route,state);syncIdentity()}
 if(sequence===routeEpoch&&generation===sessionEpoch)paintStage();
}
function fitNotificationPanel(){
 if(!['notifications','notification-history'].includes(modalKind)||remoteStates[modalKind]?.status!=='ready')return;
 const card=overlay.querySelector('.modal-card');if(!card)return;const list=card.querySelector('.notification-list'),scroll=list?.scrollTop??0;
 card.classList.remove('notification-cards-ready');card.style.height='';
 if(modalKind==='notifications')card.style.height=designRect(card).height+'px';card.classList.add('notification-cards-ready');if(list){list.scrollTop=scroll;list.tabIndex=list.scrollHeight>list.clientHeight+1?0:-1;}
}
window.addEventListener('resize',()=>{fitNotificationPanel();if(modalKind==='notifications')scheduleNotificationRead()});
function paintRemote(kind){if(modalKind!==kind)return;const card=overlay.querySelector('.modal-card'),scroll=card.querySelector('.notification-list')?.scrollTop??card.scrollTop;card.classList.remove('notification-cards-ready');card.style.height='';card.innerHTML=modalMarkup(kind);fitNotificationPanel();card.querySelector('.modal-close').focus({preventScroll:true});const list=card.querySelector('.notification-list');if(list)list.scrollTop=scroll;else card.scrollTop=scroll;if(kind==='notifications')observeNotificationCards()}
async function openRemoteModal(kind){remoteStates[kind]=session?{status:'loading'}:sessionState.status==='error'?sessionState:{status:'signedOut'};openModal(kind);if(!session)return;const generation=sessionEpoch,modalEpoch=notificationModalEpoch;
 try{const result=await (kind==='history'?api.getHistory():api.getNotifications({state:kind==='notifications'?'unread':'read'}));if(generation!==sessionEpoch||modalEpoch!==notificationModalEpoch)return;remoteStates[kind]={status:'ready',...result,items:kind==='history'?result.items:mergeNotifications([],result.items)}}
 catch(error){if(generation!==sessionEpoch||modalEpoch!==notificationModalEpoch)return;remoteStates[kind]=errorState(error);syncIdentity();paintStage()}
 paintRemote(kind);
}
async function loadMore(kind,cursor,button){
 const generation=sessionEpoch,previousUsers=dataState.users;button.disabled=true;
 try{
  if(kind==='users'){const result=await api.listUsers({cursor});if(generation!==sessionEpoch||dataState.users!==previousUsers)return;setPageData('users',{status:'ready',items:[...previousUsers.items,...result.items],nextCursor:result.nextCursor});if(normalizeRoute(location.hash)==='users'){const list=button.isConnected&&stage.querySelector('.pw04-user-rows');if(list){list.insertAdjacentHTML('beforeend',renderUserRows(result.items));if(result.nextCursor)button.dataset.cursor=result.nextCursor;else button.remove()}else paintStage()}}
  else if(['history','notifications','notification-history'].includes(kind)){const modalEpoch=notificationModalEpoch;const result=await (kind==='history'?api.getHistory({cursor}):api.getNotifications({cursor,state:kind==='notifications'?'unread':'read'}));if(generation!==sessionEpoch||modalEpoch!==notificationModalEpoch)return;remoteStates[kind]={status:'ready',items:kind==='history'?[...remoteStates[kind].items,...result.items]:mergeNotifications(remoteStates[kind].items,result.items),nextCursor:result.nextCursor};paintRemote(kind)}
  else if(['tickets','claims'].includes(kind)){const result=await api.listRandomKeys({[kind==='tickets'?'ticketCursor':'claimCursor']:cursor});if(generation!==sessionEpoch)return;const current=dataState.shop.randomKey;current[kind]={items:[...current[kind].items,...result[kind].items],nextCursor:result[kind].nextCursor};if(normalizeRoute(location.hash)==='shop')paintStage()}
 }catch(error){if(generation===sessionEpoch){errorState(error);button.textContent=message({error:error.code})}}
 finally{if(button.isConnected)button.disabled=false}
}
async function logoutAccount(){
 if(!session||logoutPending)return;
 logoutPending=true;logoutError=null;closeMenu();
 try{
  await api.logout();
  closeModal();resetPrivateState();sessionState={status:'signedOut'};syncIdentity();showLogin();
 }catch(error){
  // No presentar un fallo de red como una revocación confirmada.
  if(session){logoutError=error.code;openModal('logout')}
 }finally{logoutPending=false}
}

document.addEventListener('submit',async event=>{
 if(event.target.id!=='traditional-login')return;event.preventDefault();if(logoutPending)return;const form=event.target,submit=form.querySelector('button'),status=form.querySelector('#login-status');submit.disabled=true;status.textContent='Comprobando acceso…';
 googlePending=null;googleNotice='';const data=new FormData(form);resetPrivateState();sessionState={status:'loading'};syncIdentity();
 try{const authenticated=await api.login(data.get('nick'),data.get('password'));form.reset();history.replaceState(null,'','#home');await bootstrapSession(authenticated)}
 catch(error){sessionState={status:'error',error:error.code};profileState=sessionState;syncIdentity();showLogin(error.code);overlay.querySelector('#login-status').textContent=message({error:error.code,expiresAt:error.expiresAt});const login=overlay.querySelector('#traditional-login');login.elements.nick.value=String(data.get('nick')??'');login.elements.password.focus()}
 finally{if(submit.isConnected)submit.disabled=false}
});
const pendingPersonalChanges=new Set();
document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-equip-title]');
 if(!button||!session||pendingPersonalChanges.has('title'))return;
 const id=button.dataset.equipTitle;
 if(!profileState.profile?.achievements?.includes(id))return;
 const generation=sessionEpoch;
 pendingPersonalChanges.add('title');button.disabled=true;
 try{
  await api.equipTitle(profileState.profile.selectedTitleId===id?'':id);
  await loadProfileData();
  if(generation===sessionEpoch)paintStage();
 }catch(error){
  if(generation===sessionEpoch){const status=stage.querySelector('.achievement-update');if(status)status.textContent=error.code==='title_locked'?'Este logro aún no está desbloqueado.':message({error:error.code});button.disabled=false}
 }finally{pendingPersonalChanges.delete('title')}
});
async function savePersonalChange(kind,id,button){
 if(pendingPersonalChanges.has(kind)||!session)return;
 pendingPersonalChanges.add(kind);button.disabled=true;const generation=sessionEpoch;
 try{
  if(kind==='avatar'){
   await api.updateAvatar(id);const result=await loadProfileData();if(generation!==sessionEpoch)return;
   setAuthenticatedProfile({authenticated:true,displayName:session.nick,avatarId:result.profile?.selectedLogoAssetId});paintStage();paintRemote('album');
  }
 }catch(error){if(generation===sessionEpoch){errorState(error);if(button.isConnected){button.textContent=message({error:error.code});button.disabled=false}}}
 finally{pendingPersonalChanges.delete(kind)}
}
async function runEconomicOperation(kind,button){
 if(!session||economicOperations.get(kind)?.busy)return;
 const storageKey='pw2:pending:'+session.nick+':'+kind;let saved;try{saved=sessionStorage.getItem(storageKey)}catch{}
 const generation=sessionEpoch,operation=economicOperations.get(kind)??{id:/^[a-f0-9-]{36}$/i.test(saved??'')?saved:crypto.randomUUID()};try{sessionStorage.setItem(storageKey,operation.id)}catch{}operation.busy=true;economicOperations.set(kind,operation);button.disabled=true;
 try{
  const result=await (kind==='redeem'?api.redeemRandomKey(operation.id):kind==='fragments'?api.redeemRaffleFragments(operation.id):api.buyRaffleTicket({raffleId:'boletoSorteo2',idempotencyKey:operation.id}));
  if(generation!==sessionEpoch)return;economicOperations.delete(kind);try{sessionStorage.removeItem(storageKey)}catch{}economicReceipt=result;await loadCurrentRoute(normalizeRoute(location.hash));openModal('receipt');
 }catch(error){if(generation===sessionEpoch){operation.busy=false;if(error.code==='operation_conflict'&&kind!=='fragments'){try{const receipt=await api.getReceipt(operation.id);if(generation!==sessionEpoch)return;if(receipt.kind===(kind==='redeem'?'random-redeem':'raffle-buy')){economicReceipt=receipt;economicOperations.delete(kind);try{sessionStorage.removeItem(storageKey)}catch{}await loadCurrentRoute(normalizeRoute(location.hash));openModal('receipt');return}}catch{}button.textContent='Revisa la operación anterior en el historial antes de continuar.';button.disabled=true;return}if(['invalid_request','insufficient_balance','invalid_balance','ticket_limit','no_stock','no_active_ticket','account_inactive','inventory_missing','operation_disabled','insufficient_fragments'].includes(error.code)){economicOperations.delete(kind);try{sessionStorage.removeItem(storageKey)}catch{}}errorState(error);button.textContent=error.code==='insufficient_balance'?'No tienes saldo suficiente':message({error:error.code})+' Pulsa para reintentar.';button.disabled=error.code==='insufficient_balance'}}
}
async function launchOriginalGame(name){
 if(!session){openModal('auth');return}if(openingGame)return;openingGame=true;const generation=sessionEpoch,attempt=++gameLaunchEpoch,immersive=mobileGameView(),button=stage.querySelector(`[data-game="${name}"]`);if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
 // Solicitar fullscreen en la misma pulsación, antes de esperar a la red.
 if(immersive)openModal('game:'+name,{pending:true,immersive:true});
 try{const context=name==='PerriLand'?await api.getPerrilandContext():await api.getGameContext();if(generation!==sessionEpoch||attempt!==gameLaunchEpoch)return;
  if(name!=='PerriLand'&&context.nick!==session.nick){await bootstrapSession();return}
  const available=name==='PerriLand'?(context.available||context.isAdmin&&context.configured):context.available&&context.games?.[name]!==false;gameBootstrap={...context,csrfToken:api.getCsrfToken()};
  if(immersive&&available){const card=overlay.querySelector('.game-card');if(!card)return;card.innerHTML=gameMarkup(name);gameWindow.sync();card.querySelector('.modal-close')?.focus()}
  else {if(immersive)await gameWindow.close();if(generation!==sessionEpoch||attempt!==gameLaunchEpoch)return;openModal(available?'game:'+name:'game-unavailable')}
 }catch(error){if(generation===sessionEpoch&&attempt===gameLaunchEpoch){if(immersive)await gameWindow.close();if(generation!==sessionEpoch||attempt!==gameLaunchEpoch)return;errorState(error);openModal('game-unavailable')}}finally{if(attempt===gameLaunchEpoch){openingGame=false;if(button){button.disabled=false;button.removeAttribute('aria-busy')}}}
}

function googleErrorNotice(){
 const messages={google_session_missing:'Google ha respondido, pero no se pudo recuperar la sesión. Vuelve a intentarlo.',google_cancelled:'Has cancelado el acceso con Google.',google_expired:'El acceso con Google ha caducado. Vuelve a intentarlo.',google_conflict:'Esta cuenta de Google ya está vinculada a otra cuenta, o tu usuario tiene otra vinculación.',account_inactive:'Esta cuenta no tiene el acceso habilitado.',session_expired:'Tu sesión ha caducado. Vuelve a entrar para vincular Google.',google_unavailable:'No se pudo conectar con Google. Vuelve a intentarlo.',google_failed:'No se pudo completar el acceso con Google. Vuelve a intentarlo.',google_not_allowed:'Esta cuenta de Google no tiene el acceso habilitado.',registration_unavailable:'Entra con tu usuario y contraseña y vincula Google desde Mi perfil.'};
 return ['account_suspended','account_banned','moderation_unavailable'].includes(googleNotice)?message({error:googleNotice,expiresAt:googleUntil}):messages[googleNotice]??'';
}
function legalLinks(){
 return '<p class="access-legal"><a href="/privacidad" target="_blank" rel="noopener">Política de Privacidad</a>'+ (googleConfig.legalPublished?' · <a href="/api/legal/terms" target="_blank" rel="noopener">Condiciones del Servicio</a>':'')+'</p>';
}
function accessMarkup(){
 if(googlePending)return `<div class="modal-head"><h2 id="modal-title">Crear cuenta</h2></div>
 ${googleConfig.registrationEnabled!==false?`<form id="google-register"><div class="access-register-content">
 <p>¿Ya tienes cuenta? Entra con tu usuario y vincula Google desde tu perfil.</p>
 <div class="login-fields"><label>Elige tu nick<input name="nick" type="text" required minlength="3" maxlength="30" autocomplete="nickname" aria-describedby="nick-help" /></label><small id="nick-help">De 3 a 30 letras, números, guiones o guiones bajos.</small></div>
 ${googleConfig.legalPublished?'<label class="access-accept"><input name="acceptedTerms" type="checkbox" required /> He leído la Política de Privacidad y acepto las Condiciones del Servicio.</label>':''}
 ${legalLinks()}</div><button type="submit" class="textured-button modal-primary">Crear cuenta</button></form>`:'<p>El registro no está disponible en este momento. Si ya tienes cuenta, entra con tu usuario y contraseña.</p>'}
 <button type="button" class="textured-button access-cancel" data-action="google-cancel">Cancelar y volver al acceso</button><p id="login-status" role="status"></p>`;
 return `<div class="modal-head access-brand"><h2 id="modal-title" class="sr-only">Entrar en Perrisushi World</h2><img class="access-world-logo" src="${ASSETS}perrisushi-world.webp" alt="Perrisushi World" draggable="false" /></div>
  <form id="traditional-login"><div class="login-fields"><label>Usuario<input name="nick" type="text" required maxlength="80" autocomplete="username" /></label>
  <label>Contraseña<input name="password" type="password" required maxlength="1024" autocomplete="current-password" /></label></div>
  <button type="submit" class="textured-button modal-primary">Iniciar sesión</button><p id="login-status" role="status"></p></form>
  ${googleConfig.enabled?'<button type="button" class="textured-button google-access" data-action="google-login"><img src="./public/assets/google-g.webp" width="18" height="18" alt="" /><span>Continuar con Google</span></button>':''}${legalLinks()}`;
}
async function initializeGoogleAccess(){
 const callback=oauthCallbackPath(location);
 if(callback){location.replace(callback);return}
 const query=new URLSearchParams(location.search);googleNotice=query.get('google')??'';googleUntil=query.get('until');query.delete('until');
 if(query.has('google')){query.delete('google');history.replaceState(null,'',location.pathname+(query.size?'?'+query:'')+location.hash)}
 googlePending=null;googleLinked=null;
 const boot=bootstrapSession(),generation=sessionEpoch;
 void (async()=>{try{googleConfig=await api.googleConfig();if(googleConfig.enabled&&!session){const pending=await api.googlePending();if(generation===sessionEpoch&&pending.pending)googlePending=pending}}catch{googleConfig={enabled:false,legalPublished:false}}if(generation!==sessionEpoch)return;if(!session&&sessionState.status!=='loading'){const form=overlay.querySelector('#traditional-login');if(!form||(!form.elements.nick.value&&!form.elements.password.value))showLogin()}else void loadGoogleLink()})();
 await boot;
 if(session&&googleErrorNotice())openModal('google-error');
}
async function beginGoogle(button,password){
 if(!button||button.disabled)return;
 button.disabled=true;const status=overlay.querySelector('#google-link-status,#login-status');if(status)status.textContent='Conectando con Google…';
 try{
  const result=await api.startGoogle(password===undefined?'login':'link',password);
  const target=new URL(result.url);if(target.protocol!=='https:'||target.pathname!=='/auth/v1/authorize'||target.searchParams.get('provider')!=='google')throw {code:'google_failed'};
  location.assign(target.href);
 }catch(error){if(status)status.textContent=message({error:error.code});button.disabled=false}
}
async function cancelGoogleRegistration(button){
 button.disabled=true;
 try{await api.cancelGoogle();googlePending=null;googleNotice='';showLogin()}
 catch(error){overlay.querySelector('#login-status').textContent=message({error:error.code});button.disabled=false}
}
document.addEventListener('submit',async event=>{
 if(event.target.id==='google-link'){
  event.preventDefault();const form=event.target,password=form.elements.password.value;
  form.elements.password.value='';await beginGoogle(form.querySelector('button[type="submit"]'),password);
 }else if(event.target.id==='google-register'){
  event.preventDefault();if(!googlePending)return;
  const form=event.target,button=form.querySelector('button[type="submit"]'),status=overlay.querySelector('#login-status');if(button.disabled)return;
  button.disabled=true;status.textContent='Creando tu cuenta…';
  try{
   const result=await api.registerGoogle(form.elements.nick.value,googlePending.csrf,form.elements.acceptedTerms?.checked??false,googleConfig.legalVersion);
   googlePending=null;googleNotice='';history.replaceState(null,'','#home');await bootstrapSession(result);
  }catch(error){status.textContent=message({error:error.code});button.disabled=false}
 }
});

async function refreshGoogleStatus(button){
 if(!button||button.disabled||!session)return;button.disabled=true;const generation=sessionEpoch;
 try{
  const result=await api.googleStatus();if(generation!==sessionEpoch)return;
  googleLinked=result.linked===true;
  if(normalizeRoute(location.hash)==='profile')paintStage();
 }catch(error){
  if(generation===sessionEpoch&&button.isConnected){button.textContent='No se pudo comprobar. Reintentar';button.disabled=false}
 }
}

async function runCommunityOperation(kind,body,button,status){
 const generation=sessionEpoch,key='pw2:public:'+session.nick+':'+kind+':'+body.id;
 if(button.disabled)return;button.disabled=true;
 try{
  let operation;try{operation=JSON.parse(sessionStorage.getItem(key)??'null')}catch{}
  if(!operation){operation={...body,idempotencyKey:crypto.randomUUID()};sessionStorage.setItem(key,JSON.stringify(operation))}
  const result=await (kind==='store'?api.buyProduct(operation):api.registerRaffle(operation));if(generation!==sessionEpoch)return;
  sessionStorage.removeItem(key);await loadCurrentRoute(normalizeRoute(location.hash));if(kind==='store'&&result.acquired){const message=stage.querySelector('[data-store-status="'+body.id+'"]');if(message)message.textContent='¡COSMÉTICO ADQUIRIDO!';}
 }catch(error){if(generation!==sessionEpoch)return;if([400,403,404,409].includes(error.status)&&error.code!=='operation_conflict')sessionStorage.removeItem(key);status.textContent=message({error:error.code,expiresAt:error.expiresAt});button.disabled=false;if(kind==='store'&&['product_changed','product_unavailable','already_owned'].includes(error.code))void loadCurrentRoute(normalizeRoute(location.hash))}
}
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-store-buy]');if(!b||!session)return;
 const p=dataState.shop.catalog?.items?.find(p=>p.id===b.dataset.storeBuy);if(!p)return;
 if(!confirm('Comprar '+p.name+' por '+p.price+' '+(p.currency==='pc'?'PC':'Gemas')+'?'))return;
 void runCommunityOperation('store',{id:p.id,expectedVersion:p.version},b,b.closest('article').querySelector('[role=status]'));
});
document.addEventListener('submit',event=>{
 const form=event.target;if(!form.matches('[data-raffle-register]')||!session)return;event.preventDefault();const quantity=Number(new FormData(form).get('quantity'));
 if(!confirm('Asignar '+quantity+' boleto(s) a este sorteo? Los boletos inscritos se reservan para este evento.'))return;
 void runCommunityOperation('raffle',{id:form.dataset.raffleRegister,quantity},form.querySelector('button'),form.querySelector('[role=status]'));
});

async function refreshCommunity(force=false){
 if(!session||document.visibilityState!=='visible'||!force&&Date.now()-communityLastCheck<30000)return;
 communityLastCheck=Date.now();const generation=sessionEpoch;
 try{const fresh=await api.getCommunity({force});if(generation!==sessionEpoch)return;const changed=fresh.announcement!==communityState.announcement;communityState=fresh;if(changed){
  const route=normalizeRoute(location.hash);
  if(route==='home'||(route==='news'&&!stage.querySelector('.news-article')))paintStage();
  else if(route==='news'&&lastNewsId==='community')render();
 }}catch{}
}


document.addEventListener('click',async event=>{
 const tab=event.target.closest('[data-cosmetic-tab]');if(tab){cosmeticTab=tab.dataset.cosmeticTab;paintRemote('album');return}
 const preview=event.target.closest('[data-cosmetic-preview]');if(preview){cosmeticDraft={...profileState.cosmetics.selected,[preview.dataset.layer]:preview.dataset.cosmeticPreview};paintRemote('album');return}
 const equip=event.target.closest('[data-cosmetic-equip]');if(!equip||!session||pendingPersonalChanges.has('cosmetic'))return;
 const generation=sessionEpoch;pendingPersonalChanges.add('cosmetic');equip.disabled=true;
 try{const saved=await api.equipCosmetic(equip.dataset.layer,equip.dataset.cosmeticEquip);const result=saved.cosmetics?{...profileState,cosmetics:saved.cosmetics}:await loadProfileData();if(generation!==sessionEpoch)return;profileState=result;cosmeticDraft=null;setAuthenticatedProfile({authenticated:true,displayName:session.nick,avatarId:result.profile?.selectedLogoAssetId});paintStage();paintRemote('album')}
 catch(error){if(generation===sessionEpoch){const status=overlay.querySelector('.cosmetic-status');if(status)status.textContent=message({error:error.code});equip.disabled=false}}
 finally{pendingPersonalChanges.delete('cosmetic')}
});

document.addEventListener('keydown',event=>{
 const tab=event.target.closest('[data-cosmetic-tab]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const tabs=['background','logo','frame'],index=tabs.indexOf(cosmeticTab);cosmeticTab=tabs[event.key==='Home'?0:event.key==='End'?2:(index+(event.key==='ArrowRight'?1:2))%3];paintRemote('album');overlay.querySelector('[data-cosmetic-tab="'+cosmeticTab+'"]').focus({preventScroll:true});
});

document.addEventListener('submit',event=>{
 const form=event.target;
 if(!form.matches('#news-editor')||modalKind!=='news-editor')return;
 event.preventDefault();void publishNews(form);
});

document.addEventListener('change',event=>{
 if(event.target.matches('#news-input-image')&&modalKind==='news-editor')void selectNewsPhoto(event.target);
});
