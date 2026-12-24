import {safeNewsLink,plainNewsDocument,NEWS_BODY_LIMIT} from './news-format.js';

const isText=node=>node.nodeType===3;
const ignored=new Set(['SCRIPT','STYLE','SVG','IFRAME','OBJECT','IMG']);
function runsFor(nodes){
 const runs=[];
 function append(t,m,l){
  if(!t)return;
  const old=runs.at(-1);
  if(old&&(old.m??0)===m&&(old.l??null)===l)old.t+=t;
  else runs.push({t,...(m?{m}:{}),...(l?{l}:{})});
 }
 function walk(node,marks=0,link=null){
  if(isText(node)){append(node.nodeValue.replace(/\u00a0/g,' '),marks,link);return}
  if(node.nodeType!==1||ignored.has(node.tagName))return;
  const tag=node.tagName;
  if(tag==='BR'){append('\n',marks,link);return}
  if(['B','STRONG'].includes(tag)||/bold|^[6-9]00$/.test(node.style.fontWeight))marks|=1;
  if(['I','EM'].includes(tag)||node.style.fontStyle==='italic')marks|=2;
  if(tag==='U'||node.style.textDecorationLine.includes('underline'))marks|=4;
  if(tag==='A')link=safeNewsLink(node.getAttribute('href'));
  for(const child of node.childNodes)walk(child,marks,link);
 }
 for(const node of nodes)walk(node);
 // Los navegadores dejan un BR al final de las líneas vacías de edición.
 if(runs.at(-1)?.t.endsWith('\n'))runs.at(-1).t=runs.at(-1).t.slice(0,-1);
 return runs.filter(run=>run.t);
}
export function readNewsWriting(surface){
 const blocks=[];let pending=[];
 const flush=()=>{if(pending.length){blocks.push({k:'p',lines:[runsFor(pending)]});pending=[];}};
 for(const node of surface.childNodes){
  if(['P','DIV','H1','H2','H3','H4','H5','H6'].includes(node.nodeName)){
   flush();blocks.push({k:node.nodeName.startsWith('H')?'h':'p',lines:[runsFor(node.childNodes)]});
  }else if(['UL','OL'].includes(node.nodeName)){
   flush();const lines=[...node.children].filter(child=>child.tagName==='LI').map(child=>runsFor(child.childNodes));
   if(lines.length)blocks.push({k:node.nodeName.toLowerCase(),lines});
  }else pending.push(node);
 }
 flush();
 while(blocks.length&&!plainNewsDocument([blocks[0]]))blocks.shift();
 while(blocks.length&&!plainNewsDocument([blocks.at(-1)]))blocks.pop();
 return blocks;
}

const editingCommands={
 bold:['bold'],italic:['italic'],underline:['underline'],paragraph:['formatBlock','p'],heading:['formatBlock','h3'],
 bullets:['insertUnorderedList'],numbered:['insertOrderedList'],unlink:['unlink'],undo:['undo'],redo:['redo']
};
export function mountNewsWriting(form){
 const surface=form.querySelector('#news-writing-body'),count=form.querySelector('#news-writing-count');
 const tools=form.querySelector('.news-writing-bar'),links=form.querySelector('.news-link-box'),link=links.querySelector('input');
 const linkError=links.querySelector('[role=status]');
 let range=null;
 const selection=()=>document.getSelection();
 const remember=()=>{const s=selection();if(s.rangeCount&&surface.contains(s.anchorNode)&&surface.contains(s.focusNode))range=s.getRangeAt(0).cloneRange();};
 function focus(){
  surface.focus({preventScroll:true});
  if(range&&surface.contains(range.commonAncestorContainer)){const s=selection();s.removeAllRanges();s.addRange(range);}
 }
 function update(){
  const n=plainNewsDocument(readNewsWriting(surface)).length;
  count.textContent=n+' / '+NEWS_BODY_LIMIT+' caracteres';count.classList.toggle('over-limit',n>NEWS_BODY_LIMIT);
  for(const button of tools.querySelectorAll('[aria-pressed]')){
   const command=editingCommands[button.dataset.newsFormat]?.[0];
   const block=String(document.queryCommandValue('formatBlock')).toLowerCase();
   button.setAttribute('aria-pressed',String(command==='formatBlock'?block===(button.dataset.newsFormat==='heading'?'h3':'p'):Boolean(command&&document.queryCommandState(command))));
  }
 }
 function closeLink(){links.hidden=true;link.value='';linkError.textContent='';focus();}
 for(const evt of ['keyup','mouseup','touchend','input'])surface.addEventListener(evt,()=>{remember();update()});
 surface.addEventListener('focus',update);
 surface.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault()});
 surface.addEventListener('drop',event=>event.preventDefault());
 surface.addEventListener('paste',event=>{
  event.preventDefault();
  const text=event.clipboardData?.getData('text/plain')??'';
  if(text)document.execCommand('insertText',false,text.slice(0,NEWS_BODY_LIMIT+1));
  update();
 });
 tools.addEventListener('pointerdown',event=>{if(event.target.closest('button')){remember();event.preventDefault();}});
 tools.addEventListener('click',event=>{
  const button=event.target.closest('[data-news-format]');if(!button)return;
  const name=button.dataset.newsFormat;
  if(name==='link'){remember();links.hidden=false;link.focus();return;}
  const entry=editingCommands[name];if(!entry)return;
  focus();document.execCommand(entry[0],false,entry[1]);remember();update();
 });
 links.addEventListener('click',event=>{
  if(event.target.closest('[data-news-link-cancel]')){closeLink();return;}
  if(event.target.closest('[data-news-link-add]'))insertLink();
 });
 function insertLink(){
  const href=safeNewsLink(link.value.trim());
  if(!href){linkError.textContent='Escribe un enlace que empiece por https:// o http://.';link.focus();return;}
  focus();
  if(selection().isCollapsed){
   const element=document.createElement('a');element.href=href;element.textContent=href;
   document.execCommand('insertHTML',false,element.outerHTML);
  }else document.execCommand('createLink',false,href);
  remember();closeLink();update();
 }
 link.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();event.stopPropagation();if(event.key==='Enter')insertLink();else closeLink();}
 });
 update();
}
