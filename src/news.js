import {homeNoticeArt,homeNoticeCatalog} from './home-notices.js';
import {escapeText} from './services/live-ui.js';

const art=Object.freeze({
 'sele-help-v1':['./public/sele-assistant/assets/menu/Bellota.png','verde'],
 'perruleta-classic-v1':['./public/assets/objeto-perriboleto.png','cobre'],
 'google-login-v1':['./public/assets/google-g.webp','violeta']
});
const announcements=[...homeNoticeCatalog].reverse();

export function renderNews(hash,communityAnnouncement){
 const community=typeof communityAnnouncement==='string'&&communityAnnouncement.trim()
  ? {id:'community',label:'Aviso de la comunidad',message:communityAnnouncement} : null;
 const notices=community?[community,...announcements]:announcements;
 const id=/^#\/?news\/([a-z0-9-]+)$/i.exec(hash)?.[1];
 const notice=notices.find(item=>item.id===id);
 if(notice){
  const label=escapeText(notice.label);
  return {detail:true,content:`<article class="news-article" aria-labelledby="news-title">
   <h2 tabindex="-1" id="news-title" data-news-title="${notice.id}">${label}</h2>
   ${notice.file?`<img class="news-original" src="${homeNoticeArt(notice.file)}" alt="${label}">`:
     `<p class="news-message">${escapeText(notice.message)}</p>`}
  </article>`};
 }
 return {detail:false,content:`<ol class="news-feed" aria-label="Todas las noticias">${notices.map(item=>{
  const [image,accent]=art[item.id]??['./public/assets/logo-perriweb1.webp','vino'];
  return `<li><a class="news-card news-card--${accent}" href="#news/${item.id}" data-news-id="${item.id}">
    <span class="news-art"><img src="${image}" alt="" loading="lazy"></span>
    <strong>${escapeText(item.label)}</strong><span class="news-next" aria-hidden="true">›</span>
  </a></li>`;
 }).join('')}</ol>`};
}
