import {normalizeNewsDocument,plainNewsDocument} from '../src/news-format.js';
import {BackendError} from './repository.mjs';
import {sessionKey} from './security.mjs';

const fail=(status,code)=>{throw new BackendError(status,code)};
const newsOwner='Perrisushi';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields='id,title,body,published_at AS "publishedAt",version,(image_webp IS NOT NULL) AS "hasImage",rich_body AS "richBody"';
const titleControl=/[\x00-\x1f\x7f]/;
const bodyControl=/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

const maxImage=192*1024;
// Solo contenedores WebP estáticos y dimensiones acotadas (no SVG, animaciones ni URLs).
// https://developers.google.com/speed/webp/docs/riff_container
function decodeImage(value){
 if(typeof value!=='string'||value.length>Math.ceil(maxImage/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))fail(400,'invalid_news_image');
 const image=Buffer.from(value,'base64');
 if(image.toString('base64')!==value||image.length<26||image.length>maxImage||
  image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP'||image.readUInt32LE(4)!==image.length-8)fail(400,'invalid_news_image');
 const dimension=(w,h)=>w>=1&&h>=1&&w<=1400&&h<=1400;
 let at=12,frame=false,canvas=null,flags=0,alpha=false,profile=false;
 while(at<image.length){
  if(at+8>image.length)fail(400,'invalid_news_image');
  const name=image.toString('ascii',at,at+4),size=image.readUInt32LE(at+4),from=at+8;
  const next=from+size+(size%2);
  if(next>image.length||frame||size%2&&image[next-1]!==0)fail(400,'invalid_news_image');
  if(name==='VP8X'&&at===12&&size===10&&[0,16,32,48].includes(image[from])&&image.readUIntLE(from+1,3)===0){
   flags=image[from];
   canvas=[1+image.readUIntLE(from+4,3),1+image.readUIntLE(from+7,3)];
   if(!dimension(...canvas))fail(400,'invalid_news_image');
  }else if(name==='ICCP'&&(flags&32)&&!profile&&!alpha&&size>=128&&size<=4096&&image.readUInt32BE(from)===size&&image.toString('ascii',from+36,from+40)==='acsp')profile=true;
  else if(name==='ALPH'&&canvas&&!alpha&&size>=2&&(flags&16))alpha=true;
  else if(name==='VP8 '&&size>=10&&!(image[from]&1)&&image.readUIntLE(from+3,3)===0x2a019d){
   const w=image.readUInt16LE(from+6)&0x3fff,h=image.readUInt16LE(from+8)&0x3fff;
   if(!dimension(w,h)||canvas&&(w!==canvas[0]||h!==canvas[1]))fail(400,'invalid_news_image');
   frame=true;
  }else if(name==='VP8L'&&!alpha&&size>=5&&image[from]===0x2f){
   const bits=image.readUInt32LE(from+1),w=1+(bits&0x3fff),h=1+((bits>>>14)&0x3fff);
   if(bits>>>29||!dimension(w,h)||canvas&&(w!==canvas[0]||h!==canvas[1]))fail(400,'invalid_news_image');
   frame=true;
  }else fail(400,'invalid_news_image');
  at=next;
 }
 if(!frame||Boolean(flags&32)!==profile)fail(400,'invalid_news_image');
 return image;
}

export function createNews({pool,moderation,sourceCompatible=true}={}){
 async function tx(user,write,work){
  if(!pool||!sourceCompatible)fail(503,'news_unavailable');
  let c;
  try{
   c=await pool.connect();await c.query(write?'BEGIN':'BEGIN READ ONLY');
   await c.query("SELECT set_config('statement_timeout','8s',true),set_config('lock_timeout','4s',true)");
   const role=(await c.query(`SELECT a.is_admin FROM public.shop_sessions s
     JOIN public.shop_access a ON a.nick=s.nick JOIN public.shop_players p ON p.nick=s.nick
     WHERE s.token=$1 AND s.nick=$2 AND s.expires_at>now() AND a.active IS DISTINCT FROM false
       AND p.active IS DISTINCT FROM false ${write?'FOR SHARE OF s,a,p':''}`,
    [sessionKey(user.token),user.nick])).rows[0];
   if(!role)fail(401,'session_expired');
   const canPublish=role.is_admin===true&&user.nick===newsOwner;
   if(write===true&&!canPublish)fail(403,'admin_required');
   if(moderation?.enabled)await moderation.enforceWithClient(c,user.nick);
   const {table}=(await c.query("SELECT to_regclass('public.pw2_news_articles') AS \"table\"")).rows[0];
   if(!table||(await c.query("SELECT row_security_active('public.pw2_news_articles'::regclass) AS filtered")).rows[0]?.filtered)fail(503,'news_unavailable');
   const result=await work(c,canPublish);
   await c.query('COMMIT');return result;
  }catch(error){try{await c?.query('ROLLBACK')}catch{}if(error instanceof BackendError)throw error;fail(503,'news_unavailable')}
  finally{c?.release()}
 }
 async function read(user,params){
  if(params.size===1&&params.get('popup')==='1')return tx(user,false,async c=>{
   const item=(await c.query(`SELECT id,title,left(body,201) AS body,version,(image_webp IS NOT NULL) AS "hasImage" FROM public.pw2_news_articles a
     WHERE NOT EXISTS (SELECT 1 FROM public.pw2_news_seen s WHERE s.nick=$1 AND s.article_id=a.id)
     ORDER BY a.published_at DESC,a.id DESC LIMIT 1`,[user.nick])).rows[0];
   return {item:item??null};
  });
  const id=params.get('id'),after=params.get('after');
  if(params.size>1||params.size===1&&(!uuid.test(id??after??'')))fail(400,'invalid_request');
  return tx(user,false,async(c,canPublish)=>{
   if(id){
    const item=(await c.query('SELECT '+fields+' FROM public.pw2_news_articles WHERE id=$1',[id])).rows[0];
    if(!item)fail(404,'news_not_found');
    return {item,canPublish};
   }
   const rows=(await c.query(`SELECT ${fields} FROM public.pw2_news_articles
     WHERE $1::uuid IS NULL OR (published_at,id) < (SELECT published_at,id FROM public.pw2_news_articles WHERE id=$1)
     ORDER BY published_at DESC,id DESC LIMIT 21`,[after])).rows;
   return {items:rows.slice(0,20),next:rows.length>20?rows[19].id:null,canPublish};
  });
 }
 async function readImage(user,params){
  const id=params.get('id'),version=params.get('v');
  if(params.size!==2||!uuid.test(id??'')||!/^\d{1,10}$/.test(version??'')||Number(version)>2147483647)fail(400,'invalid_request');
  return tx(user,false,async c=>{
   const row=(await c.query('SELECT image_webp FROM public.pw2_news_articles WHERE id=$1 AND version=$2',[id,Number(version)])).rows[0];
   if(!row?.image_webp)fail(404,'news_not_found');
   return Buffer.from(row.image_webp);
  });
 }
 async function publish(user,input){
  const {id,title,body,expectedVersion}=input;
  const imageChanged=Object.hasOwn(input,'image'),richChanged=Object.hasOwn(input,'richBody');
  if(Object.keys(input).sort().join(',')!==['body','expectedVersion','id',...(imageChanged?['image']:[]),...(richChanged?['richBody']:[]),'title'].join(',')||typeof id!=='string'||!uuid.test(id)||
   typeof title!=='string'||title.length>100||!title.trim()||titleControl.test(title)||
   typeof body!=='string'||body.length>2000||bodyControl.test(body)||
   (expectedVersion!==null&&(!Number.isInteger(expectedVersion)||expectedVersion<1||expectedVersion>=2147483647)))fail(400,'invalid_news');
  const cleanTitle=title.trim(),cleanBody=body.replace(/\r\n?/g,'\n').trim();
  const rich=richChanged?normalizeNewsDocument(input.richBody):null;
  if(richChanged&&(!rich||plainNewsDocument(rich)!==cleanBody))fail(400,'invalid_news');
  const richJson=rich?JSON.stringify(rich):null;
  return tx(user,true,async c=>{
   const image=imageChanged&&input.image!==null?decodeImage(input.image):null;
   if(!cleanBody){
    if((expectedVersion===null||imageChanged)&&!image)fail(400,'invalid_news');
    if(expectedVersion!==null&&!imageChanged){
     // No quitar el único contenido de una noticia de texto (la versión sigue protegiendo la edición).
     const sameVersion=(await c.query('SELECT image_webp IS NOT NULL AS "hasImage" FROM public.pw2_news_articles WHERE id=$1 AND version=$2',[id,expectedVersion])).rows[0];
     if(sameVersion&&!sameVersion.hasImage)fail(400,'invalid_news');
    }
   }
   if(expectedVersion===null){
    const item=(await c.query(`INSERT INTO public.pw2_news_articles(id,title,body,published_by,updated_by,image_webp,rich_body)
      VALUES($1,$2,$3,$4,$4,$5,$6::jsonb) ON CONFLICT(id) DO NOTHING RETURNING ${fields}`,[id,cleanTitle,cleanBody,user.nick,image,richJson])).rows[0];
    if(item)return {item};
   }else{
    const item=(await c.query(`UPDATE public.pw2_news_articles SET title=$2,body=$3,version=version+1,updated_by=$4,updated_at=now(),image_webp=CASE WHEN $6 THEN $7::bytea ELSE image_webp END,
      rich_body=CASE WHEN $8 THEN $9::jsonb WHEN body=$3 THEN rich_body ELSE NULL END
      WHERE id=$1 AND version=$5 RETURNING ${fields}`,[id,cleanTitle,cleanBody,user.nick,expectedVersion,imageChanged,image,richChanged,richJson])).rows[0];
    if(item)return {item};
   }
   const current=(await c.query('SELECT '+fields+',updated_by,image_webp FROM public.pw2_news_articles WHERE id=$1',[id])).rows[0];
   // Si se perdió la respuesta, repetir exactamente la operación no duplica ni vuelve a editar.
   if(current?.version===(expectedVersion??0)+1&&current.updated_by===user.nick&&current.title===cleanTitle&&current.body===cleanBody&&
    (!richChanged||JSON.stringify(normalizeNewsDocument(current.richBody))===richJson)&&(!imageChanged||(image?current.image_webp&&image.equals(Buffer.from(current.image_webp)):!current.image_webp))){
    const {updated_by,image_webp,...item}=current;return {item};
   }
   fail(409,'news_changed');
  });
 }
 async function dismiss(user,body){
  if(Object.keys(body??{}).join(',')!=='id'||typeof body.id!=='string'||!uuid.test(body.id))fail(400,'invalid_request');
  return tx(user,'dismiss',async c=>{
   await c.query(`INSERT INTO public.pw2_news_seen(nick,article_id)
     SELECT $1,id FROM public.pw2_news_articles WHERE id=$2 ON CONFLICT DO NOTHING`,[user.nick,body.id]);
   return {ok:true};
  });
 }
 return {read,readImage,publish,dismiss};
}
