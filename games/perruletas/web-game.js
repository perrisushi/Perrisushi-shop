const game = document.body.dataset.game;
const obs = document.body.dataset.view === 'obs';
{
  const fitEditor = () => {
    const scale = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    document.body.style.setProperty('--app-scale', String(Math.max(0.05, scale)));
  };
  window.addEventListener('resize', fitEditor);
  fitEditor();
}
const core = game === 'v4' ? window.PerruletaCore : window.PerruletaClassicCore;
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const kinds = game === 'v4' ? ['ticket','chest','coins','gems'] : core.GEMS;
const images = game === 'v4'
  ? {ticket:'assets/perriboleto.png',chest:'assets/perricofre.png',coins:'assets/moneda.webp',gems:'assets/bolsa-gemas.png'}
  : Object.fromEntries(kinds.map(kind => [kind,'assets/gema-' + kind + '.png']));
const colors = game === 'v4'
  ? {ticket:'#ae4a9f',chest:'#1b69b1',coins:'#e2a123',gems:'#7233a0'}
  : {amarilla:'#efb928',azul:'#1678c9',morada:'#7335a5',naranja:'#ed7623',rosa:'#ce4d8c'};
const art = Object.fromEntries(kinds.map(kind => {
  const image = new Image(); image.src = images[kind]; image.onload = () => draw(); return [kind,image];
}));
let state = null, selectedUser = '', visualRotation = 0, animationFrame = 0;
let activeSpinId = '', revealedSpinId = '', csrf = '', busy = false, drawingDirect = 0;
let clockOffset = 0, lastError = '';
const duration = 4600;
const HALO_CYCLE_MS = 2250;
const haloAsset = fetch(new URL('./assets/perruleta-halo-premio.webp', import.meta.url))
  .then(response => response.ok ? response.blob() : null).catch(() => null);
let haloCycleTimer = 0, revealHideTimer = 0, haloObjectUrl = '';
function stopHalo() {
  clearTimeout(haloCycleTimer);
  $('revealHalo').removeAttribute('src');
  if (haloObjectUrl) URL.revokeObjectURL(haloObjectUrl);
  haloObjectUrl = '';
}
function playHalo(blob, remainingMs) {
  if (remainingMs <= 0) return;
  const previousUrl = haloObjectUrl;
  haloObjectUrl = URL.createObjectURL(blob);
  $('revealHalo').src = haloObjectUrl;
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  if (remainingMs > HALO_CYCLE_MS)
    haloCycleTimer = setTimeout(() => playHalo(blob, remainingMs - HALO_CYCLE_MS), HALO_CYCLE_MS);
}
const spinSound = new Audio('assets/giro-ruleta-suave-v2.wav');
spinSound.preload = 'auto';
spinSound.volume = 0.28;
function stopSpinSound() {spinSound.pause();spinSound.currentTime=0;}
function startSpinSound(spin) {
  spinSound.pause();
  const elapsed=Math.max(0,Date.now()+clockOffset-Date.parse(spin.startedAt));
  spinSound.currentTime=Math.min(duration-50,elapsed)/1000;
  void spinSound.play().catch(()=>{ /* OBS o el navegador pueden bloquear audio sin interacción. */ });
}
const normalize = angle => ((angle % 360) + 360) % 360;
function setStatus(message) {
  if ($('statusText')) $('statusText').textContent = message;
}
function draw(angle = visualRotation) {
  const size = canvas.width, center = size / 2, radius = size * (game === 'v4' ? .35 : .405);
  const turn = angle * Math.PI / 180;
  ctx.clearRect(0,0,size,size);
  const slices = game === 'v4' ? core.wheelSlices({...core.emptyRecord(),direct:drawingDirect}) : core.wheelSlices();
  for (const slice of slices) {
    const start = slice.start * Math.PI / 180 + turn, end = start + slice.span * Math.PI / 180;
    ctx.beginPath(); ctx.moveTo(center,center); ctx.arc(center,center,radius,start,end); ctx.closePath();
    ctx.fillStyle = colors[slice.kind]; ctx.fill();
    ctx.lineWidth = game === 'v4' ? 9 : 8;
    ctx.strokeStyle = game === 'v4' ? '#e7aa3c' : '#d7ad6a'; ctx.stroke();
    const at = slice.center * Math.PI / 180 + turn;
    const distance = radius * (game === 'v4' ? .59 * (slice.kind === 'coins' ? .85 : 1) : .60);
    const x = center + Math.cos(at) * distance, y = center + Math.sin(at) * distance;
    const image = art[slice.kind];
    if (image.complete && image.naturalWidth) {
      let max;
      if (game === 'v4') {
        const chord = 2 * distance * Math.sin(slice.span * Math.PI / 360);
        max = Math.min(slice.kind === 'ticket' ? 228 : 189, chord * .82);
      } else max = (slice.kind === 'amarilla' ? 207 : 180) * 1.1;
      const scale = Math.min(max / image.naturalWidth,max / image.naturalHeight);
      const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
      ctx.save();ctx.shadowColor = game === 'v4' ? 'rgba(23,8,24,.72)' : 'rgba(20,7,27,.7)';
      ctx.shadowBlur = game === 'v4' ? 22 : 20;ctx.shadowOffsetY = 10;
      ctx.drawImage(image,x-width/2,y-height/2,width,height);ctx.restore();
    }
  }
  ctx.beginPath();ctx.arc(center,center,radius * (game === 'v4' ? .075 : .065),0,Math.PI*2);
  ctx.fillStyle='#4b1f1b';ctx.fill();ctx.lineWidth=game === 'v4' ? 6 : 5;
  ctx.strokeStyle=game === 'v4' ? '#ffdb7b' : '#f5d485';ctx.stroke();
}
function setVisual(angle) { visualRotation = angle; draw(); }
function clearAnimation() { cancelAnimationFrame(animationFrame); animationFrame=0; stopSpinSound(); }
function animate(spin) {
  clearAnimation(); activeSpinId = spin.id;
  startSpinSound(spin);
  if (game === 'v4') drawingDirect = spin.directBefore ?? drawingDirect;
  const from = Number(spin.startRotation), to = Number(spin.finalRotation);
  function frame() {
    const elapsed = Math.max(0,Date.now() + clockOffset - Date.parse(spin.startedAt));
    const progress = Math.min(1,elapsed/duration), eased = 1 - (1-progress)**5;
    setVisual(from+(to-from)*eased);
    if (progress < 1) animationFrame=requestAnimationFrame(frame);
    else {stopSpinSound();activeSpinId='';setVisual(normalize(to));}
  }
  setStatus('Girando…'); frame();
}
function imageElement(kind) {
  const image = new Image();image.src=images[kind];image.alt=game === 'classic' ? 'Gema '+kind : kind;return image;
}
function reveal(spin) {
  if (!spin?.complete || !spin.prize || revealedSpinId === spin.id) return;
  clearTimeout(revealHideTimer);
  stopHalo();
  revealedSpinId = spin.id;
  const reveal=$('spinReveal');
  $('revealUser').textContent=spin.user;
  if (game === 'v4') $('revealImage').src=images[spin.prize];
  else {
    const won=state.round.winnerUserId===spin.userId;
    $('revealPrizes').replaceChildren(...(won ? core.GEMS : [spin.prize]).map(imageElement));
    reveal.classList.toggle('is-victory',won);
  }
  reveal.classList.remove('is-visible');void reveal.offsetWidth;
  reveal.classList.add('is-visible');reveal.setAttribute('aria-hidden','false');
  const revealDuration=game==='classic'&&state.round.winnerUserId===spin.userId?6000:2000;
  const startedAt=performance.now();
  void haloAsset.then(blob=>{
    if(blob&&revealedSpinId===spin.id&&reveal.classList.contains('is-visible'))
      playHalo(blob,revealDuration-(performance.now()-startedAt));
  });
  revealHideTimer=setTimeout(()=>{
    reveal.classList.remove('is-visible');reveal.setAttribute('aria-hidden','true');stopHalo();
  },revealDuration);
}
function currentRecord() {return !selectedUser ? null : state?.records.find(row=>row.user_id===selectedUser) ?? {direct_tickets:0,pc_tickets:0,fragment_ticket:false,spins_remaining:0,classic_gems:{}};}
function renderEditor() {
  if (!state) return;
  const select=$('userSelect');
  selectedUser=state.selectedUser?.id??'';
  select.replaceChildren(new Option('Selecciona usuario',''),...(obs ? state.selectedUser ? [new Option(state.selectedUser.nick,state.selectedUser.id)] : [] : state.users.map(u=>new Option(u.nick,u.id))));
  select.value=selectedUser;
  const record=obs ? state.selectedRecord : currentRecord();
  const spinning=Boolean(state.spin&&!state.spin.complete);
  if (!obs) select.disabled=spinning||busy;
  $('spinButton').disabled=busy||spinning||!record||state.round.status!=='active'||game==='v4'&&record.spins_remaining<1;
  if (game === 'v4') {
    $('spinsCount').textContent='Giros: '+(record?.spins_remaining??0)+' / 3';
    $('redeemButton').disabled=busy||spinning||!record||record.spins_remaining!==0;
    $('monthlyPrize').textContent=state.round.prize||'—';
    if (!spinning) drawingDirect=record?.direct_tickets??0;
  } else {
    const gems=record?.classic_gems??{};
    $('collection').replaceChildren(...core.GEMS.map(kind=>{const cell=document.createElement('span');cell.className='gem-cell'+(gems[kind]?' owned':'');const image=imageElement(kind),counter=document.createElement('small');counter.textContent='×'+(gems[kind]||0);cell.append(image,counter);return cell}));
    const won=state.round.winnerUserId===selectedUser;
    $('collection').classList.toggle('is-victory',won);
    $('collectionCount').textContent=won?'¡VICTORIA!':core.GEMS.filter(kind=>gems[kind]).length+' / 5 gemas distintas';
    $('roundPrize').textContent=state.round.prize||'—';
  }
  if (!spinning && !activeSpinId) draw();
}
async function getState() {
  const path=obs ? '/api/perruletas/obs?game='+game : '/api/perruletas/admin/state?game='+game;
  const headers=obs ? {'X-Overlay-Key':location.hash.slice(1)} : {};
  const response=await fetch(path,{credentials:'same-origin',headers,cache:'no-store'});
  if(!response.ok)throw Error(response.status===403?'Acceso denegado':'No se pudo consultar la Perruleta');
  return response.json();
}
async function refresh() {
  try {
    const next=await getState(),oldRound=state?.round.id;
    clockOffset=Date.parse(next.serverTime)-Date.now();state=next;lastError='';
    if (oldRound && oldRound!==next.round.id) {clearAnimation();activeSpinId='';revealedSpinId='';setVisual(next.round.rotation||0);}
    const spin=next.spin;
    if (spin&&!spin.complete && spin.id!==activeSpinId && Date.now()+clockOffset-Date.parse(spin.startedAt)<duration) animate(spin);
    if (spin?.complete && !activeSpinId && spin.id!==revealedSpinId) {
      if (game==='v4') drawingDirect=next.round.displayDirect;
      setVisual(normalize(spin.finalRotation));
      reveal(spin);
    }
    if (!spin && !activeSpinId) setVisual(next.round.rotation||0);
    renderEditor();
  } catch(error) {if(lastError!==error.message){lastError=error.message;setStatus(error.message)}}
}
async function action(name,extra={}) {
  if (busy) return;
  busy=true;renderEditor();
  try {
    const response=await fetch('/api/perruletas/admin/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({game,action:name,operationId:crypto.randomUUID(),...extra})});
    const data=await response.json();if(!response.ok)throw Error(data.error||'No se pudo guardar');
    if (name==='spin' && data.spin) animate(data.spin);
    await refresh();
  } catch(error){setStatus(error.message)}finally{busy=false;renderEditor()}
}
async function start() {
  if(!obs){
    const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw Error('Inicia sesión como administrador');
    csrf=response.headers.get('x-csrf-token')||'';
    $('userSelect').onchange=event=>{selectedUser=event.target.value;if(window.parent!==window)window.parent.postMessage({type:'perruleta-selected-user',userId:selectedUser},location.origin);else action('selectUser',{userId:selectedUser||null})};
    $('addUser').onclick=()=>{
      const input=$('newUser'),name=input.value.trim().toLocaleLowerCase('es-ES');
      const found=state?.users.find(u=>u.nick.toLocaleLowerCase('es-ES')===name);
      if(!found){setStatus('Selecciona una cuenta registrada en PerriWeb.');return}
      selectedUser=found.id;input.value='';if(window.parent!==window)window.parent.postMessage({type:'perruleta-selected-user',userId:selectedUser},location.origin);else action('selectUser',{userId:selectedUser});
    };
    $('spinButton').onclick=()=>selectedUser&&action('spin',{userId:selectedUser});
    if(game==='v4')$('redeemButton').onclick=()=>selectedUser&&action('grantSpins',{userId:selectedUser});
    window.addEventListener('keydown',event=>{if(event.code==='Space'&&!/INPUT|SELECT|BUTTON|TEXTAREA/.test(document.activeElement?.tagName||'')){event.preventDefault();$('spinButton').click()}});
  } else if(!/^[a-f0-9]{64}$/.test(location.hash.slice(1))) throw Error('Falta la clave de solo lectura para OBS');
  await refresh();setInterval(refresh,1000);
}
draw();start().catch(error=>setStatus(error.message));
window.addEventListener('message',event=>{
  if(obs||event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='perruleta-select-user')return;
  if(event.data.userId===''||state?.users.some(user=>user.id===event.data.userId))selectedUser=event.data.userId;
});
