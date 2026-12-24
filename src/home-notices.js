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
  layer.innerHTML='<div class="home-notice-card" role="dialog" aria-modal="true" aria-label="Aviso de PerriWeb"><img class="home-notice-art" alt=""><button class="home-notice-close" type="button" aria-label="Cerrar aviso"><img src="'+asset+'menu/boton-cerrar-sele.png" alt=""></button><section class="home-news-card" hidden><span class="home-news-kicker">Nueva noticia</span><h2 id="home-news-title"></h2><img class="home-news-image" alt="" hidden><p></p><div class="home-news-actions"><button type="button" class="textured-button" data-read-news>Leer noticia</button><button type="button" class="textured-button" data-close-news>Cerrar</button></div></section></div>';
  document.body.append(layer);
  const art=layer.querySelector('.home-notice-art');
  const close=layer.querySelector('.home-notice-close');
  const dialog=layer.firstElementChild,story=layer.querySelector('.home-news-card');
  const storyImage=story.querySelector('img'),readStory=story.querySelector('[data-read-news]');
  const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  let nick=null,dismissed=new Set(),pendingNews=new Set(),nextStory=null,current=null,loading=false,epoch=0,previousFocus=null;
  const localKey=account=>'pw2-home-notices:'+account;
  const newsKey=account=>'pw2-news-pending:'+account;
  const load=(key,valid)=>{try{return new Set(JSON.parse(localStorage.getItem(key)??'[]').filter(valid))}catch{return new Set()}};
  const save=(key,set)=>{try{localStorage.setItem(key,JSON.stringify([...set].slice(-50)))}catch{}};
  const localSeen=account=>load(localKey(account),id=>notices.some(item=>item.id===id));
  const canShow=()=>nick&&stage.classList.contains('show-home')&&document.body.dataset.access==='ready'&&siteOverlay.hidden&&document.querySelector('.sele-popup-layer')?.hidden!==false;
  function hide({restore=false}={}){
    const wasOpen=!layer.hidden;layer.hidden=true;current=null;
    if(wasOpen){scene.inert=false;if(restore&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});previousFocus=null}
  }
  function showNext(){
    if(!canShow()){hide();return}
    if(loading||current&&!layer.hidden)return;
    const original=notices.find(item=>!dismissed.has(item.id));
    const next=original??nextStory;
    if(!next){hide();return}
    const isNews=!original;
    current={id:next.id,isNews};layer.dataset.notice=next.id;
    layer.classList.toggle('has-news',isNews);
    art.hidden=close.hidden=isNews;story.hidden=!isNews;
    if(isNews){
      dialog.removeAttribute('aria-label');dialog.setAttribute('aria-labelledby','home-news-title');
      story.querySelector('h2').textContent=next.title;
      const body=next.body?.replace(/\s+/g,' ').trim()??'';
      story.querySelector('p').textContent=body.length>200?body.slice(0,200).trimEnd()+'…':body;
      storyImage.hidden=next.hasImage!==true||!Number.isSafeInteger(next.version);
      if(!storyImage.hidden)storyImage.src='/api/news/image?id='+next.id+'&v='+next.version;
      else storyImage.removeAttribute('src');
    }else{
      dialog.removeAttribute('aria-labelledby');dialog.setAttribute('aria-label','Aviso de PerriWeb');
      art.src=homeNoticeArt(next.file);art.alt=next.label;
    }
    previousFocus=document.activeElement;layer.hidden=false;scene.inert=true;
    (isNews?readStory:close).focus({preventScroll:true});
  }
  async function syncOne(account,id){
    try{
      await api.dismissNews(id);
      if(nick===account){pendingNews.delete(id);save(newsKey(account),pendingNews)}
    }catch{}
  }
  function dismiss({read=false}={}){
    if(!current)return;
    const {id,isNews}=current,account=nick;
    if(!isNews){
      dismissed.add(id);const seen=localSeen(account);seen.add(id);save(localKey(account),seen);
      hide({restore:true});showNext();void api.dismissHomeNotice(id).catch(()=>{});return;
    }
    pendingNews.add(id);save(newsKey(account),pendingNews);nextStory=null;hide({restore:!read});
    if(read)location.hash='news/'+id;
    const generation=epoch;
    void syncOne(account,id).then(()=>{if(!read&&generation===epoch&&!pendingNews.has(id))void refresh()});
  }
  close.addEventListener('click',()=>dismiss());
  story.querySelector('[data-close-news]').addEventListener('click',()=>dismiss());
  readStory.addEventListener('click',()=>dismiss({read:true}));
  layer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss()}
    if(event.key==='Tab'&&current){
      const loop=current.isNews?[readStory,story.querySelector('[data-close-news]')]:[close];
      if(document.activeElement===(event.shiftKey?loop[0]:loop.at(-1))){
        event.preventDefault();(event.shiftKey?loop.at(-1):loop[0]).focus();
      }
    }
  });
  const observer=new MutationObserver(()=>showNext());
  observer.observe(stage,{attributes:true,attributeFilter:['class']});
  observer.observe(siteOverlay,{attributes:true,attributeFilter:['hidden']});
  observer.observe(document.body,{attributes:true,attributeFilter:['data-access']});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&canShow())void refresh()});
  async function refresh(){
    if(!canShow()||loading)return;
    const requestEpoch=++epoch,account=nick;
    const valid=()=>requestEpoch===epoch&&account===nick;
    loading=true;
    const loadOriginal=async()=>{
      try{
        const result=await api.getHomeNotices();
        if(valid()){
          const remote=new Set(Array.isArray(result.dismissed)?result.dismissed:[]);
          const local=localSeen(account);
          dismissed=new Set([...remote,...local]);
          for(const id of local)if(!remote.has(id))void api.dismissHomeNotice(id).catch(()=>{});
        }
      }catch{if(valid())dismissed=localSeen(account)}
    };
    const loadStory=async()=>{
      await Promise.all([...pendingNews].map(id=>syncOne(account,id)));
      if(!valid())return;
      try{
        const {item}=await api.getNews({popup:'1'});
        if(valid())nextStory=item&&uuid.test(item.id)&&!pendingNews.has(item.id)?item:null;
      }catch{if(valid())nextStory=null}
    };
    try{await Promise.all([loadOriginal(),loadStory()])}
    finally{if(valid()){loading=false;showNext()}}
  }
  return {enterHome(){if(!current)void refresh()},setUser(value){
    const next=typeof value==='string'?value:null;
    if(next===nick){showNext();return}
    hide();nick=next;epoch++;dismissed=next?localSeen(next):new Set();
    pendingNews=next?load(newsKey(next),id=>uuid.test(id)):new Set();nextStory=null;loading=false;
    if(next)void refresh();
  }};
}
