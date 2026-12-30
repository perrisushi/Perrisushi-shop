export const homeNoticeCatalog = Object.freeze([
  {id:'sele-help-v1',file:'sele-ayuda-gif.gif',label:'Sele te puede ayudar ahora'},
  {id:'perruleta-classic-v1',file:'perruleta-classic-gif.gif',label:'Perruleta Classic de vuelta en Twitch'},
  {id:'google-login-v1',file:'sele-noticia-google.gif',label:'Inicia sesión con Google desde Perfil'}
].map(Object.freeze));
const notices=homeNoticeCatalog;
export const homeNoticeArt = file => asset+'notices/'+file;
const asset='./public/sele-assistant/assets/';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function homeNoticeImage(item){
 if(item?.file&&notices.some(notice=>notice.id===item.id&&notice.file===item.file))return homeNoticeArt(item.file);
 return item?.hasImage===true&&uuid.test(item.id)&&Number.isSafeInteger(item.version)&&item.version>0
   ? '/api/news/image?id='+item.id+'&v='+item.version : '';
}

// Usa el primer párrafo; no encadena encabezados y listas en el aviso.
export function homeNoticeExcerpt(body,title=''){
 const first=typeof body==='string'?body.trim().split(/\n\s*\n/,1)[0].replace(/\s+/g,' '):'';
 if(!first||first===title)return '';
 if(first.length<=185)return first;
 const end=first.lastIndexOf(' ',185);
 return first.slice(0,end>130?end:185).trimEnd()+'…';
}

export function createHomeNotices({api,stage,scene,siteOverlay}) {
  const layer=document.createElement('div');
  layer.className='home-notice-layer';
  layer.hidden=true;
  layer.innerHTML=`<section class="home-notice-card" role="dialog" aria-modal="true" aria-labelledby="home-news-title">
    <div class="home-news-card">
      <span class="home-news-kicker">Nueva noticia</span>
      <h2 id="home-news-title"></h2>
      <p hidden></p>
      <img class="home-news-image" alt="" hidden>
    </div>
    <div class="home-news-actions">
      <button type="button" class="textured-button" data-read-news>Ver más</button>
      <button type="button" class="home-notice-close" aria-label="Cerrar aviso"><img src="${asset}menu/boton-cerrar-sele.png" alt=""></button>
    </div>
  </section>`;
  document.body.append(layer);
  const close=layer.querySelector('.home-notice-close'),readStory=layer.querySelector('[data-read-news]');
  const card=layer.querySelector('.home-news-card'),picture=layer.querySelector('.home-news-image');
  const dialog=layer.querySelector('.home-notice-card');
  function setVisual(visual){
    card.classList.toggle('home-news-card--visual',visual);
    dialog.classList.toggle('home-notice-card--visual',visual);
    picture.hidden=!visual;
  }
  picture.addEventListener('error',()=>{if(current&&!picture.hidden)setVisual(false)});
  let nick=null,dismissed=new Set(),pendingNews=new Set(),nextStory=null,current=null,loading=false,epoch=0,previousFocus=null;
  const localKey=account=>'pw2-home-notices:'+account;
  const newsKey=account=>'pw2-news-pending:'+account;
  const load=(key,valid)=>{try{return new Set(JSON.parse(localStorage.getItem(key)??'[]').filter(valid))}catch{return new Set()}};
  const save=(key,set)=>{try{localStorage.setItem(key,JSON.stringify([...set].slice(-50)))}catch{}};
  const localSeen=account=>load(localKey(account),id=>notices.some(item=>item.id===id));
  const canShow=()=>nick&&stage.classList.contains('show-home')&&document.body.dataset.access==='ready'&&siteOverlay.hidden&&document.querySelector('.sele-popup-layer')?.hidden!==false;
  function hide({restore=false}={}){
    const wasOpen=!layer.hidden;layer.hidden=true;current=null;picture.removeAttribute('src');setVisual(false);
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
    const title=isNews?next.title:next.label;
    const body=isNews?homeNoticeExcerpt(next.body,title):'';
    layer.querySelector('h2').textContent=title;
    const excerpt=layer.querySelector('p');excerpt.hidden=!body;
    excerpt.textContent=body;
    const image=homeNoticeImage(next);
    setVisual(Boolean(image));
    if(image)picture.src=image;else picture.removeAttribute('src');
    previousFocus=document.activeElement;layer.hidden=false;scene.inert=true;
    readStory.focus({preventScroll:true});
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
      hide({restore:!read});void api.dismissHomeNotice(id).catch(()=>{});
      if(read)location.hash='news/'+id;else showNext();
      return;
    }
    pendingNews.add(id);save(newsKey(account),pendingNews);nextStory=null;hide({restore:!read});
    if(read)location.hash='news/'+id;
    const generation=epoch;
    void syncOne(account,id).then(()=>{if(!read&&generation===epoch&&!pendingNews.has(id))void refresh()});
  }
  close.addEventListener('click',()=>dismiss());
  readStory.addEventListener('click',()=>dismiss({read:true}));
  layer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss()}
    if(event.key==='Tab'&&current){
      const loop=[readStory,close];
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
