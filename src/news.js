import {newsDocumentHtml,legacyNewsEditorHtml} from './news-format.js';
import {homeNoticeArt,homeNoticeCatalog} from './home-notices.js';
import {escapeText} from './services/live-ui.js';

const art=Object.freeze({
 'sele-help-v1':['./public/sele-assistant/assets/menu/Bellota.png','verde'],
 'perruleta-classic-v1':['./public/assets/objeto-perriboleto.png','cobre'],
 'google-login-v1':['./public/assets/google-g.webp','violeta']
});
const announcements=[...homeNoticeCatalog].reverse();
const dates=new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeZone:'Europe/Madrid'});
export const newsId=hash=>/^#\/?news\/([a-z0-9-]+)$/i.exec(hash)?.[1];
export const isPublishedNewsId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
export function newsImageUrl(item){
 return item?.hasImage===true&&isPublishedNewsId(item.id)&&Number.isSafeInteger(item.version)&&item.version>0
  ? '/api/news/image?id='+item.id+'&v='+item.version : '';
}
export async function makeNewsImage(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024||file.size<1)
  throw new Error('Elige una imagen JPG, PNG o WebP de hasta 12 MB.');
 const bitmap=await createImageBitmap(file);
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>36000000)throw new Error('Esa imagen es demasiado grande.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('El navegador no puede preparar la imagen.');
  for(const size of [1400,1100,850]){
   const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const quality of [.86,.73,.60]){
    const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
    if(!image||image.type!=='image/webp')throw new Error('El navegador no puede guardar la imagen en WebP.');
    if(image.size>192*1024)continue;
    return await new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer la imagen.'));
     reader.readAsDataURL(image);
    });
   }
  }
  throw new Error('Prueba con una imagen más pequeña.');
 }finally{bitmap.close();}
}
const dateMarkup=value=>Number.isFinite(Date.parse(value))?`<time datetime="${escapeText(value)}">${dates.format(new Date(value))}</time>`:'';

// Texto adicional: la ficha completa lo muestra directamente.
export const newsBodyMarkup=(message,richBody)=>{
 const text=typeof message==='string'?message.trim():'';
 return text?`<div class="news-message">${newsDocumentHtml(richBody)||escapeText(text)}</div>`:'';
};
export function renderNews(hash,communityAnnouncement,state={}){
 const community=typeof communityAnnouncement==='string'&&communityAnnouncement.trim()
  ? {id:'community',label:'Aviso de la comunidad',message:communityAnnouncement} : null;
 const notices=community?[community,...announcements]:announcements;
 const published=(state.items??[]).filter(item=>isPublishedNewsId(item.id)).map(item=>({...item,label:item.title,message:item.body}));
 const id=newsId(hash);
 const current=state.current?.id===id?state.current:null;
 const notice=[...notices,...published,...(current?[{...current,label:current.title,message:current.body}]:[])].find(item=>item.id===id);
 if(notice){
  const label=escapeText(notice.label),photo=newsImageUrl(notice);
  const image=notice.file?homeNoticeArt(notice.file):photo;
  const copy=newsBodyMarkup(notice.message,notice.richBody);
  return {detail:true,content:`<article class="news-article${image?' news-article--visual':''}${copy?' news-article--with-copy':''}" aria-labelledby="news-title">
   ${image?'':dateMarkup(notice.publishedAt)}
   <h2 tabindex="-1" id="news-title"${image?' class="sr-only"':''} data-news-title="${notice.id}">${label}</h2>
   ${image?`<div class="news-figure"><img class="${notice.file?'news-original':'news-photo'}" src="${escapeText(image)}" alt=""></div>`:''}
   ${copy}
   ${state.canPublish&&isPublishedNewsId(notice.id)?'<button type="button" class="textured-button news-edit" data-action="news-edit">Editar noticia</button>':''}
  </article>`};
 }
 const info=state.loading?'Cargando noticias…':state.error??'';
 if(isPublishedNewsId(id))return {detail:true,content:`<div class="news-list-status" role="status">${escapeText(info||'Esta noticia no está disponible.')}</div>`};
 return {detail:false,content:`
  ${info?`<p class="news-list-status" role="status">${escapeText(info)}</p>`:''}
  <ol class="news-feed" aria-label="Todas las noticias">${[...published,...notices].map(item=>{
   const [fallback,accent]=art[item.id]??['./public/assets/logo-perriweb1.webp','vino'],photo=newsImageUrl(item);
   return `<li><a class="news-card news-card--${accent}" href="#news/${item.id}" data-news-id="${item.id}">
    <span class="news-art${photo?' news-art--photo':''}"><img src="${escapeText(photo||fallback)}" alt="" loading="lazy"></span>
    <span class="news-card-copy">${dateMarkup(item.publishedAt)}<strong>${escapeText(item.label)}</strong></span><span class="news-next" aria-hidden="true">›</span>
   </a></li>`;
  }).join('')}</ol>
  ${state.next?`<button class="textured-button news-more" type="button" data-action="news-more"${state.loading?' disabled':''}>Cargar más</button>`:''}`};
}

export function newsEditorMarkup(item){
 const edit=Number.isInteger(item.version),photo=newsImageUrl(item);
 return `<div class="modal-head"><h2 id="modal-title">${edit?'Editar noticia':'Nueva noticia'}</h2><button type="button" class="modal-close" data-action="close-modal" aria-label="Cerrar">×</button></div>
 <form id="news-editor" class="news-editor">
  <div class="news-editor-fields">
   <div><label for="news-input-title">Título para el listado</label><input id="news-input-title" name="title" maxlength="100" required value="${escapeText(item.title)}"></div>
   <div class="news-writing">
    <strong id="news-writing-label">Texto de la noticia</strong>
    <span id="news-writing-hint">Si la imagen lo explica todo, deja el texto en blanco. Si añades texto, se verá debajo de la imagen al abrir la noticia.</span>
    <div class="news-writing-bar" role="group" aria-label="Formato del texto">
     <button type="button" data-news-format="bold" aria-label="Negrita" title="Negrita" aria-pressed="false"><b>N</b></button>
     <button type="button" data-news-format="italic" aria-label="Cursiva" title="Cursiva" aria-pressed="false"><i>C</i></button>
     <button type="button" data-news-format="underline" aria-label="Subrayado" title="Subrayado" aria-pressed="false"><u>S</u></button>
     <span class="news-writing-divider" aria-hidden="true"></span>
     <button type="button" data-news-format="paragraph" aria-pressed="false">Párrafo</button>
     <button type="button" data-news-format="heading" aria-pressed="false">Subtítulo</button>
     <button type="button" data-news-format="bullets" aria-label="Lista con viñetas" aria-pressed="false">• Lista</button>
     <button type="button" data-news-format="numbered" aria-label="Lista numerada" aria-pressed="false">1. Lista</button>
     <span class="news-writing-divider" aria-hidden="true"></span>
     <button type="button" data-news-format="link">Enlace</button>
     <button type="button" data-news-format="unlink" aria-label="Quitar enlace" title="Quitar enlace">Quitar enlace</button>
     <button type="button" data-news-format="undo" aria-label="Deshacer" title="Deshacer">↶</button>
     <button type="button" data-news-format="redo" aria-label="Rehacer" title="Rehacer">↷</button>
    </div>
    <div class="news-link-box" hidden>
     <label for="news-link-input">Dirección del enlace</label>
     <input id="news-link-input" type="url" inputmode="url" placeholder="https://…">
     <div><button type="button" data-news-link-add>Insertar</button> <button type="button" data-news-link-cancel>Cancelar</button></div><p role="status"></p>
    </div>
    <div id="news-writing-body" class="news-writing-body news-message" contenteditable="true" role="textbox"
     aria-labelledby="news-writing-label" aria-multiline="true"
     aria-describedby="news-writing-hint news-writing-count" spellcheck="true" lang="es">${newsDocumentHtml(item.richBody,{editing:true})||legacyNewsEditorHtml(item.body)}</div>
    <span id="news-writing-count" class="news-writing-count"></span>
   </div>
   <div class="news-image-field">
    <span class="news-image-label">Imagen <small>(opcional)</small></span>
    <input id="news-input-image" class="sr-only news-image-input" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="news-image-status">
    <label for="news-input-image" class="textured-button news-image-pick">Subir imagen</label>
    <div class="news-image-selection" ${photo?'':'hidden'}>
     <img ${photo?`src="${escapeText(photo)}"`:''} alt="">
     <button type="button" class="textured-button" data-action="news-image-remove">Quitar imagen</button>
    </div>
    <p id="news-image-status" class="news-image-status" role="status">JPG, PNG o WebP hasta 12 MB.</p>
   </div>
  </div>
  <article class="news-article news-editor-preview" hidden aria-label="Vista previa"><h3></h3><img class="news-photo" alt="" hidden><div class="news-preview-copy"></div></article>
  <p class="news-editor-status" role="status" aria-live="polite"></p>
  <div class="news-editor-actions">
   <button type="button" class="textured-button" data-action="news-preview">Vista previa</button>
   <button type="submit" class="textured-button news-publish">${edit?'Guardar cambios':'Publicar noticia'}</button>
  </div>
 </form>`;
}
