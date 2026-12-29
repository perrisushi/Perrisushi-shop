const $ = id => document.getElementById(id);
let game = 'v4', state = null, csrf = '', busy = false, userId = '';
const fields = {
  v4:[['spins_remaining','Giros disponibles'],['direct_tickets','Perriboletos de la ruleta'],['pc_tickets','Perriboletos comprados por PC']],
  classic:[['amarilla','Gema amarilla'],['azul','Gema azul'],['morada','Gema morada'],['naranja','Gema naranja'],['rosa','Gema rosa']]
};
function status(value) { $('status').textContent=value==='perruletas_unavailable'?'No se pueden cargar los datos de las ruletas ahora mismo.':value; }
function current() {return state?.records.find(row=>row.user_id===userId);}
function sendSelection() { $('wheelFrame').contentWindow?.postMessage({type:'perruleta-select-user',userId},location.origin); }
function selectUser(next) {
  if(busy||next===userId)return;
  userId=next;render();sendSelection();
  perform('selectUser',{userId:next||null});
}
async function load() {
  const response=await fetch('/api/perruletas/admin/state?game='+game,{credentials:'same-origin',cache:'no-store'});
  const data=await response.json();if(!response.ok)throw Error(data.error||'No se pudo cargar');
  const old=state?.round.id;state=data;
  if(!busy)userId=data.selectedUser?.id??'';
  if(old!==data.round.id) $('prize').value=data.round.prize||'';
  render();
}
function render() {
  if(!state)return;
  const select=$('user');
  select.replaceChildren(new Option('Selecciona usuario',''),...state.users.map(u=>new Option(u.nick,u.id)));
  if(!state.users.some(u=>u.id===userId))userId='';select.value=userId;
  const p=current(),gems=p?.classic_gems??{};
  if(document.activeElement!==$('prize'))$('prize').value=state.round.prize||'';
  $('progress').textContent=game==='v4'
    ? 'Ruleta: '+(p?.direct_tickets??0)+'/3 · PC: '+(p?.pc_tickets??0)+'/3 · Fragmentos recibidos: '+(p?.fragments_obtained??0)+'/3 · Canje: '+(p?.fragment_ticket?'1':'0')+'/1 · Total: '+((p?.direct_tickets??0)+(p?.pc_tickets??0)+(p?.fragment_ticket?1:0))+'/7 · Giros: '+(p?.spins_remaining??0)
    : 'Gemas distintas: '+Object.values(gems).filter(value=>value>0).length+'/5 · '+Object.entries(gems).map(([kind,value])=>kind+' ×'+value).join(', ');
  const field=$('field'), previous=field.value;
  field.replaceChildren(...fields[game].map(([key,label])=>new Option(label,key)));
  if(fields[game].some(([key])=>key===previous))field.value=previous;
  $('v4Actions').hidden=game!=='v4';
  $('renew').textContent=game==='v4'?'Iniciar nuevo sorteo':'Iniciar nueva ronda';
  $('renewText').textContent=game==='v4'
    ? 'Archiva este sorteo y reinicia boleto_sorteo1, boleto_sorteo2 y mini_sorteo. Classic no cambia.'
    : 'Archiva esta ronda y reinicia las gemas. La Perruleta 4.0 y el inventario no cambian.';
  $('redeem').disabled=busy||!p||p.fragment_ticket||p.pc_tickets>=3;
  $('drawWinner').disabled=busy||game!=='v4'||state.round.status!=='active';
  $('correct').disabled=busy||!userId;
  select.disabled=busy;
  $('savePrize').disabled=busy;
  $('renew').disabled=busy;
}
async function perform(action,extra={}) {
  if(busy)return;busy=true;render();
  try{
    const response=await fetch('/api/perruletas/admin/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({game,action,operationId:crypto.randomUUID(),...extra})});
    const result=await response.json();if(!response.ok)throw Error(result.error||'No se pudo guardar');
    await load();status('Cambio guardado.');
  }catch(error){if(action==='selectUser'){userId=state?.selectedUser?.id??'';sendSelection()}status(({room_still_open:'Cierra primero las inscripciones en Sorteo → Sala Sorteo.',no_participants:'No hay boletos inscritos en este sorteo.'})[error.message]??error.message)}finally{busy=false;render()}
}
async function switchGame(next) {
  if(next===game)return;game=next;state=null;userId='';
  document.querySelectorAll('nav button').forEach(button=>button.classList.toggle('active',button.dataset.game===game));
  $('v4Actions').hidden=game!=='v4';
  $('gameTitle').textContent=game==='v4'?'Perruleta 4.0':'Perruleta Classic';
  $('wheelFrame').src=game+'/index.html';$('wheelFrame').title=$('gameTitle').textContent;
  status('Cargando…');try{await load();status('Lista para administrar.')}catch(error){status(error.message)}
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==$('wheelFrame').contentWindow||event.data?.type!=='perruleta-selected-user')return;
  if(event.data.userId===''||state?.users.some(u=>u.id===event.data.userId))selectUser(event.data.userId);
});
document.querySelectorAll('nav button').forEach(button=>button.onclick=()=>switchGame(button.dataset.game));
$('user').onchange=event=>selectUser(event.target.value);
$('savePrize').onclick=()=>perform('setPrize',{prize:$('prize').value});
$('redeem').onclick=()=>userId&&perform('redeemFragments',{userId});
$('drawWinner').onclick=()=>{if(confirm('¿Sortear ya el ganador? Cada uno de los hasta 7 boletos por usuario tendrá la misma probabilidad.'))perform('draw',{confirmed:true})};
$('correct').onclick=()=>{
  const value=Number($('value').value);if(!userId||!Number.isInteger(value)||value<0){status('Introduce una cantidad válida y selecciona usuario.');return}
  if(confirm('¿Guardar esta corrección en el registro del usuario?'))perform('correct',{userId,field:$('field').value,value,confirmed:true});
};
$('renew').onclick=()=>{
  const target=game==='v4'?'todos los boletos y fragmentos del sorteo':'todas las colecciones de gemas de esta ronda';
  if(confirm('¿Iniciar un nuevo '+(game==='v4'?'sorteo':'ciclo')+'? Se reiniciarán '+target+'.'))perform('newRound',{confirmed:true});
};
$('export').onclick=()=>{
  if(!state)return;const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download='perruleta-'+game+'-ronda-'+state.round.number+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
(async()=>{try{const session=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});if(!session.ok)throw Error('Inicia sesión como administrador');csrf=session.headers.get('x-csrf-token')||'';await load();status('Lista para administrar.');setInterval(()=>{if(!busy)load().catch(error=>status(error.message))},2500)}catch(error){status(error.message)}})();
