import {renderPerrilogo} from './perrilogo.js';
import {itemDetails,achievementName,achievementNames} from './help-content.js';
export const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localLogos=new Set(['abeja-1','abuela-1','amparo-1','buho-1','cabra-1','cami-1','croqueta-1','esq-1','estresario-1','gato-1','panda-1','pelusa-1','perriweb1','slime-1','slime-2']);
export const logoId=id=>localLogos.has(String(id??'').replace(/^logo-/,''))?String(id).replace(/^logo-/,''):'perriweb1';
const itemIcons={escudo:'escudo-madera',monedas:'moneda',polvo_gema:'gemas',llaves:'llave',perri_cofres:'perricofre',perri_cofres_minijuego:'cofre-minijuego',random_key:'random-key',boleto_sorteo1:'boleto',boleto_sorteo2:'boleto',mini_sorteo:'boleto',duelo:'duelo',perricita:'perricita',chatarra:'chatarra',espada:'espada',espada_lv2:'espada',espada_lv3:'espada',espada_legendaria:'espada-legendaria',escudo_madera:'escudo-madera',escudo_metal:'escudo-metal',escudo_legendario:'escudo-legendario',casco_sushi:'casco',guantes_sushi:'guantes',pechera_sushi:'pechera',pantalones_sushi:'pantalones',botas_sushi:'botas',agua_divina:'agua-divina',espada_sagrada:'espada-sagrada',gema_experiencia:'gema-experiencia',incubadora_mejorada:'incubadora',pocion_divina:'pocion',reloj_cronotiempo:'reloj',bolsa_gemas:'bolsa-gemas',bolsa_especial:'bolsa-especial',bolsa_chatarra:'bolsa-chatarra',saco_chatarra:'bolsa-chatarra',cajita_armas:'caja-armas',revivir_pet:'revivir',cuchillo:'espada',collar:'perricita',pinza_real:'pinza-real'};
const itemImage=id=>`<img src="${escapeText(id==='mini_sorteo'?'./public/assets/objeto-mini-sorteo.png':id==='boleto_sorteo1'||id==='boleto_sorteo2'?'./public/assets/objeto-perriboleto.png':id==='perri_cofres'?'./public/assets/objeto-perricofre.png':Object.hasOwn(itemIcons,id)?"./public/assets/objeto-"+itemIcons[id]+".webp":itemDetails(id).image)}" alt="" loading="lazy"/>`;
export const labels={loading:'Cargando…',signedOut:'Inicia sesión para consultar tus datos.',empty:'No hay datos disponibles.',backend_not_configured:'El acceso no está disponible. Inténtalo más tarde.',backend_unavailable:'No se pudo conectar. Vuelve a intentarlo.',session_expired:'La sesión ha caducado. Vuelve a entrar.',invalid_credentials:'Usuario o contraseña incorrectos.',too_many_requests:'Demasiados intentos. Espera antes de volver a intentarlo.',operation_disabled:'Esta operación no está disponible.',session_writes_disabled:'No se pudo iniciar sesión. Inténtalo más tarde.',error:'No se pudo completar la consulta.'};
export const message=state=>(labels[state?.error]??labels[state?.status]??labels.error)+(state?.error==='account_suspended'&&Number.isFinite(Date.parse(state.expiresAt))?' Fecha de finalización: '+new Date(state.expiresAt).toLocaleString('es-ES')+'.':'');
Object.assign(labels,{account_suspended:'Tu cuenta está suspendida temporalmente.',account_banned:'Tu cuenta ha sido suspendida permanentemente.',moderation_unavailable:'No se pudo comprobar el estado de tu cuenta. Inténtalo de nuevo.',service_maintenance:'Esta sección está en mantenimiento. Inténtalo más tarde.'});
Object.assign(labels,{origin_mismatch:'Abre la web desde su dirección principal y vuelve a entrar. (A01)',proxy_auth_required:'El acceso no está disponible. Comunica este error: A02.',cross_site_request:'Abre la web directamente y vuelve a intentarlo. (A03)',csrf_invalid:'Recarga la página y vuelve a intentarlo. (A04)',unsupported_media_type:'Recarga la página y vuelve a intentarlo. (A05)'});
export const achievementText=value=>(Array.isArray(value)?value:[value]).map(achievementName).filter(Boolean).join(' · ')||'—';
Object.assign(labels,{chest_unavailable:'No hay cofres vigentes disponibles para abrir.',inventory_mismatch:'No se pudo abrir este objeto. Vuelve a intentarlo.',item_not_owned:'No tienes unidades disponibles para abrir.',operation_conflict:'Esta operación ya se utilizó con otros datos.',insufficient_balance:'No tienes saldo suficiente.',ticket_limit:'Has alcanzado el máximo de boletos.',no_stock:'No quedan claves disponibles.',no_active_ticket:'No tienes un ticket activo sin caducar.',economy_unavailable:'No se pudo confirmar la operación. Pulsa para reintentar.',games_not_configured:'Los juegos no están disponibles. Inténtalo más tarde.',games_unavailable:'No se pudo confirmar la acción del juego.'});
export function stateNotice(state){return `<p role="status">${escapeText(message(state))}</p>`}
export function pager(next,kind){return next?`<button type="button" class="textured-button" data-live-next="${kind}" data-cursor="${escapeText(next)}">Cargar más</button>`:''}
export const dataState={users:{status:'signedOut'},inventory:{status:'signedOut'},shop:{status:'signedOut'},raffles:{status:'signedOut'}};
export function setPageData(kind,state){dataState[kind]=state}
const rosterNumber=new Intl.NumberFormat('es-ES',{useGrouping:'always'});
export const renderUserRows=items=>(items??[]).map(u=>{
 const title=achievementName(u.selectedTitleId),isNumeric=typeof u.pc==='number'&&Number.isFinite(u.pc);
 const points=isNumeric?rosterNumber.format(u.pc):u.pc??'—';
 return `<div class="pw04-user-row${title?' has-user-title':''}" role="row">
  <div class="pw04-user-name" role="cell">${renderPerrilogo(u.perrilogo??{logo:u.logoId},'user-perrilogo')}<strong>${escapeText(u.nick)}</strong></div>
  <div class="pw04-user-achievements" role="cell"${title?'':' hidden'}>${title?`<span class="user-title">${escapeText(title)}</span>`: ''}</div>
  <div class="pw04-user-points" role="cell">${escapeText(points)}</div>
 </div>`;
}).join('');
export function renderLiveUsers(){
 const s=dataState.users;
 const body=s.status!=='ready'?stateNotice(s):!s.items?.length?'<p role="status">No hay usuarios para mostrar.</p>':'';
 return `<section class="pw04-users pw04-panel">${body?`<div class="user-roster-notice">${body}</div>`:`
  <div class="pw04-user-table" role="table" aria-label="Usuarios registrados">
   <div class="pw04-user-head" role="row"><span role="columnheader">Usuario</span><span class="user-title-heading" role="columnheader">Logro</span><span role="columnheader">PerriCoins</span></div>
   <div class="pw04-user-rows" role="rowgroup">${renderUserRows(s.items)}</div>
  </div>${s.nextCursor?`<div class="user-roster-more">${pager(s.nextCursor,'users')}</div>`:''}`}</section>`;
}
const inventoryNumber=new Intl.NumberFormat('es-ES',{useGrouping:'always'});
const inventoryAmount=value=>typeof value==='number'?inventoryNumber.format(value):value??'—';
export function renderLiveInventory(){
 const s=dataState.inventory,row=s.inventory;
 const fields=row?Object.entries(row).filter(([key,value])=>!['pc','monedas','updated_at'].includes(key)&&typeof value==='number'&&value!==0):[];
 const balance=(label,value,art)=>`<div class="inventory-balance"><span class="inventory-balance-mark">${art}</span><dl><dt>${label}</dt><dd>${escapeText(inventoryAmount(value))}</dd></dl></div>`;
 const notice=s.status!=='ready'?stateNotice(s):!row||!fields.length?'<p role="status">No tienes objetos en el inventario.</p>':'';
 return `<section class="pw04-inventory pw04-panel"><div class="pw04-inventory-balances">
 ${balance('Monedas',row?.monedas,'<img src="./public/assets/moneda.webp" alt=""/>')}
 ${balance('PerriCoins',row?.pc,'<span aria-hidden="true">PC</span>')}
 </div>${notice?`<div class="inventory-notice">${notice}</div>`:''}
 <div class="pw04-inventory-main" ${fields.length?'':'hidden'}>
 <div class="pw04-inventory-grid" aria-label="Objetos del inventario">${fields.map(([id,value])=>{
  const name=escapeText(itemDetails(id).name),quantity=escapeText(inventoryAmount(value));
  return `<button type="button" class="pw04-inventory-slot pw04-filled" data-live-item="${escapeText(id)}" aria-label="${name}: ${quantity}">
   <div class="inventory-art">${itemImage(id)}<span class="pw04-quantity">${quantity}</span></div>
   <span class="inventory-slot-name">${name}</span>
  </button>`;
 }).join('')}</div></div></section>`;
}
function renderRandomKey(){const s=dataState.shop,key=s.randomKey;return `<section class="pw04-shop pw04-panel"><div id="pw04-panel-random" class="pw04-shop-section"><div class="pw04-shop-feature"><img src="./public/assets/icono-notificacion-objetos.webp" alt=""/><h3>Random Key</h3></div>${s.status!=='ready'?stateNotice(s):`<p>Random Key en inventario: ${escapeText(key?.inventoryRandomKey??'—')}</p><h3>Tickets propios</h3>${(key?.tickets?.items??[]).map(t=>`<p>${escapeText(t.status)} · ${escapeText(t.expires_at??'Sin caducidad indicada')}</p>`).join('')||'<p>Sin tickets.</p>'}${pager(key?.tickets?.nextCursor,'tickets')}<h3>Canjes anteriores</h3>${(key?.claims?.items??[]).map(c=>`<p>${escapeText(c.game)} · <code>${escapeText(c.key)}</code></p>`).join('')||'<p>Sin canjes.</p>'}${pager(key?.claims?.nextCursor,'claims')}`}${key?.operationsEnabled?'<button type="button" class="textured-button pw04-shop-cta" data-economy="redeem">Canjear Random Key</button>':''}</div></section>`}
export const shopSelection={tab:'cosmetics',category:'backgrounds'};
const cosmeticCategories=[['backgrounds','Fondos de logo'],['frames','Marcos']];
const shopEmpty=()=>'<div class="store-empty"><span>Sin artículos</span></div>';
const storeProducts=(items,s)=>!s.catalog?stateNotice(s):items.length?`<div class="store-products">${items.map(p=>{
 const cosmetic=['background','frame'].includes(p.reward_type),owned=cosmetic&&s.cosmetics?.owned?.[p.reward_type]?.includes(p.reward_id),insufficient=cosmetic&&Number(s.balances?.pc)<p.price;
 return `<article class="store-product">${cosmetic?renderPerrilogo({...s.cosmetics?.selected,[p.reward_type]:p.reward_id}):itemImage(p.reward_id)}<h3>${escapeText(p.name)}</h3><p>${escapeText(p.price)} ${p.currency==='pc'?'PC':'Gemas'}</p>${p.stock===null?'':`<p>Disponibles: ${escapeText(p.stock)}</p>`}${owned?'<p>ADQUIRIDO</p>':s.catalog?.maintenance?'<p>En mantenimiento</p>':!p.enabled||p.stock===0?'<p>No disponible</p>':insufficient?'<p>PC insuficientes</p>':`<button type="button" class="textured-button" data-store-buy="${p.id}" data-version="${p.version}">Comprar${cosmetic?' — '+escapeText(p.price)+' PC':''}</button>`}<p data-store-status="${p.id}" role="status"></p></article>`}).join('')}</div>`:shopEmpty();
export function renderLiveShop(){
  const s=dataState.shop,utility=shopSelection.tab==='utility';
 return `<section class="perri-store pw04-panel" aria-label="PerriTienda">${s.catalog?.maintenance?`<p role="status">${escapeText(s.catalog.message||'PerriTienda está en mantenimiento.')}</p>`:''}
 <div class="store-wallet" aria-label="Saldo disponible"><div><span>PC</span><strong>${escapeText(s.balances?.pc??'—')}</strong></div><div><img src="./public/assets/objeto-gemas.webp" alt=""/><span>Gemas</span><strong>${escapeText(s.balances?.gemas??'—')}</strong></div></div>
  <div class="store-tabs" role="tablist" aria-label="Secciones de PerriTienda">${[['cosmetics','COSMÉTICOS'],['utility','UTILIDAD']].map(([id,label])=>`<button type="button" role="tab" id="store-tab-${id}" data-store-tab="${id}" aria-controls="store-panel-${id}" aria-selected="${shopSelection.tab===id}" tabindex="${shopSelection.tab===id?0:-1}">${label}<small>${id==='utility'?'Gemas':'PC'}</small></button>`).join('')}</div>
  <div id="store-panel-cosmetics" class="store-panel" role="tabpanel" aria-labelledby="store-tab-cosmetics" ${utility?'hidden':''}>
 <div class="store-categories" role="tablist" aria-label="Categorías de cosméticos">${cosmeticCategories.map(([id,label])=>`<button type="button" role="tab" id="store-category-${id}" data-store-category="${id}" aria-controls="store-items-${id}" aria-selected="${shopSelection.category===id}" tabindex="${shopSelection.category===id?0:-1}">${label}</button>`).join('')}</div>
 ${cosmeticCategories.map(([id])=>`<div id="store-items-${id}" role="tabpanel" aria-labelledby="store-category-${id}" data-store-items="${id}" ${shopSelection.category===id?'':'hidden'}>${s.status==='error'?stateNotice(s):storeProducts((s.catalog?.items??[]).filter(p=>p.category===id),s)}</div>`).join('')}</div>
 <div id="store-panel-utility" class="store-panel" role="tabpanel" aria-labelledby="store-tab-utility" ${utility?'':'hidden'}>${s.status==='error'?stateNotice(s):storeProducts((s.catalog?.items??[]).filter(p=>p.category==='utility'),s)}</div>
 </section>`;
}

export function renderLiveRaffles(){
 const s=dataState.raffles,raffles=s.raffles,exchange=raffles?.fragmentExchange,tickets=raffles?.tickets;
 const canBuy=s.status==='ready'&&raffles?.operationsEnabled&&Number(exchange?.purchased??0)<3;
 const canFuse=exchange?.available&&!exchange.fragmentTicket&&Number(tickets?.mini_sorteo??0)>=3&&Number(exchange.fragmentsObtained??0)>=3&&Number(tickets?.boleto_sorteo1??0)+Number(tickets?.boleto_sorteo2??0)<7&&Number(tickets?.boleto_sorteo2??0)<4;
 const purchaseCount=Number(exchange?.purchased);
 const showCount=exchange&&Number.isInteger(purchaseCount)&&purchaseCount>=0;
 return `<section class="pw04-raffles pw04-panel"><div id="raffle-buy-panel" role="tabpanel" aria-labelledby="raffle-buy-tab" data-raffle-panel="buy">
  <div class="raffles-purchase">
   <div class="raffles-purchase-main"><img class="raffles-purchase-ticket" src="./public/assets/objeto-perriboleto.png" alt="Boleto de sorteo" loading="eager"/><button type="button" class="textured-button pw04-shop-cta" data-economy="buy" ${canBuy?'':'disabled'}>Comprar boleto${raffles?.policy?.price?` · ${escapeText(raffles.policy.price)} PC`:''}</button>
    ${s.status==='ready'&&!raffles?.operationsEnabled?'<p role="status">Compra no disponible ahora.</p>':''}
   </div>
   <div class="raffle-account-note">
    <span class="raffle-kicker">Límite de compra</span>
    <p>Máximo 3 por cuenta${showCount?` · ${escapeText(purchaseCount)} / 3`:''}</p>
    ${showCount?`<div class="raffle-capacity" aria-hidden="true">${[1,2,3].map(step=>`<i class="${step<=purchaseCount?'is-filled':''}"></i>`).join('')}</div>`:''}
    <p class="raffle-note-detail">Inscribe el boleto en Sala Sorteo.</p>
   </div>
  </div>
  ${canFuse?`<aside class="raffle-fragments"><img src="./public/assets/objeto-mini-sorteo.png" alt="" loading="lazy"><div><strong>Boleto extra</strong><p>Ya puedes unir tus fragmentos.</p></div><button type="button" class="textured-button pw04-shop-cta" data-economy="fragments">Unir 3 fragmentos → boleto extra</button></aside>`:''}
  ${s.status!=='ready'?stateNotice(s):''}
 </div><div id="raffle-room-panel" role="tabpanel" aria-labelledby="raffle-room-tab" data-raffle-panel="room" tabindex="0" hidden>
  <div class="raffle-intro"><h2>Sala del sorteo</h2>${s.events?.mode==='v4'?'':'<p>Consulta las inscripciones y los resultados.</p>'}</div>
  ${renderRaffleEvents(s.events)}
 </div></section>`;
}

function renderWheelRound(data){
 const r=data.wheelRound;
 const status=data.maintenance?`<p role="status">${escapeText(data.message||'Sorteos está en mantenimiento.')}</p>`:'';
 if(!r)return `<div class="raffle-events">${status}<p>No hay sorteos disponibles.</p></div>`;
 const total=r.direct+r.purchased+r.chest,active=r.status==='active';
 return `<div class="raffle-events">${status}<article>
  <h2>${escapeText(r.title||'Sorteo mensual')}</h2>
  <p class="raffle-event-status" data-state="${active?'open':'closed'}">${active?'En curso':'Ronda cerrada'}</p>
  <p class="raffle-event-entries">Tus boletos <strong>${total} / 7</strong></p>
  <dl class="raffle-ticket-sources">
   <div><dt>Perruleta</dt><dd>${r.direct} / 3</dd></div>
   <div><dt>Comprados en la web</dt><dd>${r.purchased} / 3</dd></div>
   <div><dt>Fragmentos de cofres</dt><dd>${r.chest} / 1</dd></div>
  </dl>
  ${active?'<p class="raffle-auto-entry">Tus boletos cuentan automáticamente. No tienes que inscribirte.</p>':''}
 </article></div>`;
}

export function renderRaffleEvents(data){if(data?.mode==='v4')return renderWheelRound(data);return `<div class="raffle-events">${data?.maintenance?`<p role="status">${escapeText(data.message||'Sorteos está en mantenimiento.')}</p>`:''}${(data?.events??[]).map(r=>{const count=data.entries?.find(e=>e.raffle_id===r.id)?.tickets??0;const opened=!data?.maintenance&&r.state==='open'&&Date.now()>=Date.parse(r.opens_at)&&Date.now()<Date.parse(r.closes_at);return `<article><h2>${escapeText(r.name)}</h2><p class="raffle-event-status" data-state="${escapeText(r.state)}">${({open:'Inscripciones abiertas',closed:'Inscripciones cerradas',drawn:'Sorteo realizado',archived:'Resultado archivado'})[r.state]??''}</p><p>${new Date(r.opens_at).toLocaleString('es-ES')} – ${new Date(r.closes_at).toLocaleString('es-ES')}</p><p class="raffle-event-entries">Tus participaciones: <strong>${count} / 4</strong></p>${r.winner?`<p>Ganador: <strong>${escapeText(r.winner)}</strong></p>`:''}${opened&&count<4?`<form data-raffle-register="${r.id}"><label>Boletos a inscribir<input name="quantity" type="number" min="1" max="${4-count}" value="1" required></label><button type="submit" class="textured-button">Inscribirme</button><p role="status"></p></form>`:''}</article>`}).join('')||'<p>No hay sorteos disponibles.</p>'}</div>`}
Object.assign(labels,{cosmetic_not_owned:'No tienes este cosmético.',exclusive_cosmetic:'Este recurso está reservado y no se puede conceder ni vender.',product_changed:'El producto ha cambiado. Consulta de nuevo su precio.',product_unavailable:'Este producto no está disponible.',already_owned:'Ya tienes este Perrilogo.',raffle_integrity_error:'No se pueden verificar los boletos de este sorteo. Contacta con administración.',raffle_closed:'Las inscripciones están cerradas.',insufficient_tickets:'No tienes suficientes boletos.',community_unavailable:'No se pudo completar la operación. Inténtalo de nuevo.'});

// Tienda y Sorteos mantienen rutas independientes.
Object.assign(labels,{google_not_allowed:'Esta cuenta de Google no tiene el acceso habilitado.',google_unavailable:'No se pudo conectar con Google. Vuelve a intentarlo.',google_failed:'No se pudo completar el acceso con Google.',google_expired:'El acceso con Google ha caducado. Vuelve a intentarlo.',google_conflict:'La cuenta ya tiene una vinculación diferente. Entra con tu cuenta original.',google_already_signed_in:'Ya tienes una sesión iniciada. Recarga la página.',registration_unavailable:'El registro no está disponible en este momento.',nick_invalid:'Elige un nick de 3 a 30 letras, números, guiones o guiones bajos.',nick_unavailable:'Ese nick ya está ocupado. Si es tu cuenta, entra con tu usuario y contraseña.',account_inactive:'Esta cuenta no tiene el acceso habilitado.'});

Object.assign(labels,{legal_changed:'Las condiciones han cambiado. Recarga la página y revísalas antes de crear la cuenta.'});

export function renderSelectedAchievement(profile){
 const name=achievementName(profile?.selectedTitleId);
 return name?`<p class="profile-selected-title" aria-label="Logro seleccionado">${escapeText(name)}</p>`:'';
}
export function renderProfileAchievements(profile){
 const selected=profile?.selectedTitleId;
 const entries=[...new Set(Array.isArray(profile?.achievements)?profile.achievements:[])].map(id=>({id,name:achievementName(id)})).filter(entry=>entry.name);
 const equipped=entries.find(entry=>entry.id===selected)?.name;
 return `<details class="profile-achievements"><summary><span class="achievement-heading">Logros</span><span class="achievement-summary">${equipped?`Equipado: ${escapeText(equipped)}`:`${entries.length} obtenido${entries.length===1?'':'s'}`}</span></summary>${entries.length?`<ul>${entries.map(({id,name})=>`<li class="profile-achievement${id===selected?' is-selected':''}"><span class="achievement-name">${escapeText(name)}</span>${Object.hasOwn(achievementNames,id)?`<button type="button" class="achievement-state achievement-equip" data-equip-title="${escapeText(id)}">${id===selected?'Seleccionado · Quitar título':'Equipar'}</button>`:`<span class="achievement-state">${id===selected?'Seleccionado':'Obtenido'}</span>`}</li>`).join('')}</ul>`:'<p class="profile-achievements-empty">Sin logros obtenidos.</p>'}<p class="achievement-update" role="status"></p></details>`;
}
