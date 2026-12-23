export const homeNoticeCatalog = Object.freeze([
  {id:'sele-help-v1',file:'sele-ayuda-gif.gif',label:'Sele te puede ayudar ahora'},
  {id:'perruleta-classic-v1',file:'perruleta-classic-gif.gif',label:'Perruleta Classic de vuelta en Twitch'},
  {id:'google-login-v1',file:'sele-noticia-google.gif',label:'Inicia sesión con Google desde Perfil'}
].map(Object.freeze));
const notices=homeNoticeCatalog;
export const homeNoticeArt = file => asset+'notices/'+file;
const asset='./public/sele-assistant/assets/';

export function createHomeNotices({api,stage,scene,siteOverlay}) {
  const layer=document.createElement('div');
  layer.className='home-notice-layer';
  layer.hidden=true;
  layer.innerHTML='<div class="home-notice-card" role="dialog" aria-modal="true" aria-label="Aviso de PerriWeb"><img class="home-notice-art" alt=""><button class="home-notice-close" type="button" aria-label="Cerrar aviso"><img src="'+asset+'menu/boton-cerrar-sele.png" alt=""></button></div>';
  document.body.append(layer);
  const art=layer.querySelector('.home-notice-art');
  const close=layer.querySelector('.home-notice-close');
  let nick=null,dismissed=new Set(),current=null,loading=false,epoch=0;
  const localKey=account=>'pw2-home-notices:'+account;
  const localSeen=account=>{try{return new Set(JSON.parse(localStorage.getItem(localKey(account))??'[]').filter(id=>notices.some(item=>item.id===id)))}catch{return new Set()}};
  const remember=(account,id)=>{try{const seen=localSeen(account);seen.add(id);localStorage.setItem(localKey(account),JSON.stringify([...seen]))}catch{}};
  const canShow=()=>nick&&stage.classList.contains('show-home')&&document.body.dataset.access==='ready'&&siteOverlay.hidden&&document.querySelector('.sele-popup-layer')?.hidden!==false;
  function hide(){layer.hidden=true;current=null;scene.inert=false}
  function showNext(){
    if(!canShow()||loading){if(!layer.hidden)hide();return}
    const next=notices.find(item=>!dismissed.has(item.id));
    if(!next){hide();return}
    if(current?.id===next.id&&!layer.hidden)return;
    current=next;layer.dataset.notice=next.id;art.src=homeNoticeArt(next.file);art.alt=next.label;
    layer.hidden=false;scene.inert=true;close.focus({preventScroll:true});
  }
  close.addEventListener('click',()=>{
    if(!current)return;
    const id=current.id,account=nick;
    dismissed.add(id);remember(account,id);hide();showNext();
    void api.dismissHomeNotice(id).catch(()=>{});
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
    try{
      const result=await api.getHomeNotices();
      if(requestEpoch===epoch&&account===nick){
        const remote=new Set(Array.isArray(result.dismissed)?result.dismissed:[]);
        const pending=[...localSeen(account)].filter(id=>!remote.has(id));
        dismissed=new Set([...remote,...pending]);
        for(const id of pending)void api.dismissHomeNotice(id).catch(()=>{});
      }
    }catch{if(requestEpoch===epoch)dismissed=localSeen(account)}
    finally{if(requestEpoch===epoch){loading=false;showNext()}}
  }
  return {setUser(value){
    const next=typeof value==='string'?value:null;
    if(next===nick){showNext();return}
    nick=next;epoch++;dismissed=next?localSeen(next):new Set();loading=false;hide();
    if(next)void refresh();
  }};
}
