// Formato cerrado de noticias. Compartido por el editor y la validación del servidor.
export const NEWS_BODY_LIMIT=2000;
const control=/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const esc=text=>String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function safeNewsLink(value){
 if(typeof value!=='string'||value.length>500)return null;
 try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=500?u.href:null}catch{return null}
}
export const plainNewsDocument=blocks=>blocks.map(block=>block.lines.map(line=>line.map(run=>run.t).join('')).join('\n')).join('\n\n').trim();
export function normalizeNewsDocument(input){
 if(!Array.isArray(input)||input.length>100)return null;
 let count=0,length=0;
 const canonical=[];
 for(const item of input){
  if(!item||Object.keys(item).sort().join(',')!=='k,lines'||!['p','h','ul','ol'].includes(item.k)||!Array.isArray(item.lines)||!item.lines.length||item.lines.length>100||
   ['p','h'].includes(item.k)&&item.lines.length!==1)return null;
  const lines=[];
  for(const line of item.lines){
   if(!Array.isArray(line))return null;
   const runs=[];
   for(const run of line){
    if(!run||Object.keys(run).some(key=>!['t','m','l'].includes(key))||typeof run.t!=='string'||control.test(run.t))return null;
    const marks=run.m??0,link=run.l===undefined?null:safeNewsLink(run.l);
    if(!Number.isInteger(marks)||marks<0||marks>7||run.l!==undefined&&!link)return null;
    if(++count>250||(length+=run.t.length)>NEWS_BODY_LIMIT)return null;
    if(run.t)runs.push({t:run.t,...(marks?{m:marks}:{}),...(link?{l:link}:{})});
   }
   lines.push(runs);
  }
  canonical.push({k:item.k,lines});
 }
 if(plainNewsDocument(canonical).length>NEWS_BODY_LIMIT||JSON.stringify(canonical).length>18000)return null;
 return canonical;
}
const wrap=(tag,html)=>'<'+tag+'>'+html+'</'+tag+'>';
export function newsDocumentHtml(document,{editing=false}={}){
 const blocks=normalizeNewsDocument(document);
 if(!blocks)return '';
 const line=runs=>runs.map(({t,m=0,l})=>{
  let html=esc(t).replace(/\r\n?|\n/g,'<br>');
  if(m&1)html=wrap('strong',html);
  if(m&2)html=wrap('em',html);
  if(m&4)html=wrap('u',html);
  if(l)html='<a href="'+esc(l)+'"'+(editing?'':' target="_blank" rel="noopener noreferrer"')+'>'+html+'</a>';
  return html;
 }).join('')||'<br>';
 return blocks.map(({k,lines})=>['ul','ol'].includes(k)?wrap(k,lines.map(runs=>wrap('li',line(runs))).join('')):wrap(k==='h'?'h3':'p',line(lines[0]))).join('');
}
export function legacyNewsEditorHtml(value){
 return String(value??'').split(/\r?\n\r?\n/).map(line=>wrap('p',esc(line).replace(/\r?\n/g,'<br>')||'<br>')).join('');
}
