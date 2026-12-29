'use strict';
// An exact copy of the idle body. Only the active arm gets its own, separately drawn cel.
window.ReyPinzas=(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const imagenes=[null,...[1,2,3].map(i=>{const img=new Image();img.src='rey/detalle-'+i+'.png';return img})];
 const cache=new WeakMap();
 const recetas={
  i:{
    region:[[27,17],[145,19],[149,51],[146,98],[153,131],[139,157],[118,170],[94,165],[31,151]],
    cuadros:[null,[1,-2,3],[3,4,3]]
  },
  d:{
    region:[[306,40],[418,43],[422,135],[391,158],[352,178],[318,172],[305,153],[313,136],[312,114]],
    cuadros:[null,[1,3,1],[2,1,1]]
  }
 };
 function trazo(ctx,xy){ctx.beginPath();for(let i=0;i<xy.length;i++){const [x,y]=xy[i];if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}ctx.closePath();}
 function armar(base,e,img,data){
  const c=document.createElement('canvas');c.width=448;c.height=360;
  const ctx=c.getContext('2d',{alpha:true});ctx.drawImage(base,0,0);
  // Cut back to the shoulder. The inner edge feathers across only the joint.
  const ma=document.createElement('canvas');ma.width=448;ma.height=360;
  const m=ma.getContext('2d',{alpha:true});m.filter='blur(2px)';
  trazo(m,recetas[e.lado].region);m.fill();m.filter='none';
  const mas=m.getImageData(0,0,448,360);const v=mas.data;
  for(let i=3;i<v.length;i+=4){
   const x=((i-3)/4)%448,y=Math.floor((i-3)/4/448);
   if(y>128){
     const n=(e.lado==='i'?145-x:x-312);
     v[i]=Math.round(v[i]*Math.min(1,Math.max(0,n/14)));
   }
   if(y>=168)v[i]=Math.round(v[i]*Math.max(0,(174-y)/6));
  }
  m.putImageData(mas,0,0);
  const cel=document.createElement('canvas');cel.width=448;cel.height=360;
  const cc=cel.getContext('2d',{alpha:true});cc.drawImage(img,data[1],data[2]);
  cc.globalCompositeOperation='destination-in';cc.drawImage(ma,0,0);
  ctx.globalCompositeOperation='destination-out';ctx.drawImage(ma,0,0);
  ctx.globalCompositeOperation='source-over';ctx.drawImage(cel,0,0);
  return c;
 }
 const ciclo=7600;
 function estado(ms){
  if(reduce.matches)return null;
  const t=Math.max(0,ms)%ciclo,lado=t>=4000?'i':'d';
  const f=t-(lado==='i'?4550:920);
  if(f<0||f>=1050)return null;
  return {lado,idx:f<140?1:f<810?2:1};
 }
 function fotograma(base,ms){
  const e=estado(ms);if(!e)return base;
  const data=recetas[e.lado].cuadros[e.idx], img=imagenes[data[0]];
  if(!img.complete||!img.naturalWidth)return base;
  let m=cache.get(base);if(!m){m=new Map();cache.set(base,m);}
  const id=e.lado+e.idx;
  if(!m.has(id))m.set(id,armar(base,e,img,data));
  return m.get(id);
 }
 return {fotograma,estado,ciclo,preparar:()=>Promise.all(imagenes.slice(1).map(x=>x.decode()))};
})();
