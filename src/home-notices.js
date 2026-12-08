const notices = [
  {id:'sele-help-v1',file:'sele-ayuda-gif.gif',label:'Sele te puede ayudar ahora'},
  {id:'perruleta-classic-v1',file:'perruleta-classic-gif.gif',label:'Perruleta Classic de vuelta en Twitch'}
];
const asset='./public/sele-assistant/assets/';

export function createHomeNotices({api,stage,scene,siteOverlay}) {
  const layer=document.createElement('div');
  layer.className='home-notice-layer';
  layer.hidden=true;
  layer.innerHTML='<div class="home-notice-card" role="dialog" aria-modal="true" aria-label="Aviso de PerriWeb"><img class="home-notice-art" alt=""><button class="home-notice-close" type="button" aria-label="Cerrar aviso"><img src="'+asset+'menu/boton-cerrar-sele.png" alt=""></button><p class="home-notice-error" role="alert" hidden>No se pudo guardar el cierre. Inténtalo otra vez.</p></div>';
  document.body.append(layer);
  const art=layer.querySelector('.home-notice-art');
  const close=layer.querySelector('.home-notice-close');
  const error=layer.querySelector('.home-notice-error');
  let nick=null,dismissed=new Set(),current=null,loading=false,saving=false,epoch=0;
  const canShow=()=>nick&&stage.classList.contains('show-home')&&document.body.dataset.access==='ready'&&siteOverlay.hidden&&document.querySelector('.sele-popup-layer')?.hidden!==false;
  function hide(){layer.hidden=true;current=null;scene.inert=false}
  function showNext(){
    if(!canShow()||loading||saving){if(!layer.hidden)hide();return}
    const next=notices.find(item=>!dismissed.has(item.id));
    if(!next){hide();return}
    if(current?.id===next.id&&!layer.hidden)return;
    current=next;art.src=asset+'notices/'+next.file;art.alt=next.label;
    error.hidden=true;layer.hidden=false;scene.inert=true;close.focus({preventScroll:true});
  }
  close.addEventListener('click',async()=>{
    if(!current||saving)return;
    saving=true;close.disabled=true;error.hidden=true;
    const id=current.id,account=nick,requestEpoch=epoch;
    try{
      await api.dismissHomeNotice(id);
      if(requestEpoch===epoch&&account===nick){dismissed.add(id);hide()}
    }catch{if(requestEpoch===epoch)error.hidden=false}
    finally{saving=false;close.disabled=false;showNext()}
  });
  const observer=new MutationObserver(()=>showNext());
  observer.observe(stage,{attributes:true,attributeFilter:['class']});
  observer.observe(siteOverlay,{attributes:true,attributeFilter:['hidden']});
  observer.observe(document.body,{attributes:true,attributeFilter:['data-access']});
  window.addEventListener('hashchange',()=>queueMicrotask(showNext));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&nick)void refresh()});
  async function refresh(){
    const requestEpoch=++epoch,account=nick;
    if(!account)return;
    loading=true;if(!layer.hidden)hide();
    try{const result=await api.getHomeNotices();if(requestEpoch===epoch&&account===nick)dismissed=new Set(Array.isArray(result.dismissed)?result.dismissed:[])}
    catch{if(requestEpoch===epoch)dismissed=new Set(notices.map(item=>item.id))}
    finally{if(requestEpoch===epoch){loading=false;showNext()}}
  }
  return {setUser(value){
    const next=typeof value==='string'?value:null;
    if(next===nick){showNext();return}
    nick=next;epoch++;dismissed=new Set();loading=false;hide();
    if(next)void refresh();
  }};
}
