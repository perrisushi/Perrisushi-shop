'use strict';
// Ground coordinates in the authored orthographic screen grid.
const SalaMapa=(()=>{
 const PASO=5,DY=.72;
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 const estaLibre=(bx,by,map)=>{
  const {minX,maxX,minY,maxY,bordes}=map;
  return bx>=minX&&bx<=maxX&&by>=minY&&by<=maxY&&!bordes.some(b=>bx>b.x1&&bx<b.x2&&by>b.y1&&by<b.y2);
 };
 function recta(a,b,map){
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/1.8));
  for(let i=0;i<=n;i++)if(!estaLibre(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,map))return false;
  return true;
 }
 function buscar(inicio,fin,map){
  if(recta(inicio,fin,map))return[fin];
  const {minX,minY,maxX,maxY}=map;
  const w=Math.floor((maxX-minX)/PASO)+1,h=Math.floor((maxY-minY)/PASO)+1;
  const pos=i=>({x:minX+(i%w)*PASO,y:minY+Math.floor(i/w)*PASO});
  const cerca=p=>{
   let mejor=-1,d=Infinity;
   const ix=Math.round((p.x-minX)/PASO),iy=Math.round((p.y-minY)/PASO);
   for(let j=Math.max(0,iy-2);j<=Math.min(h-1,iy+2);j++)for(let i=Math.max(0,ix-2);i<=Math.min(w-1,ix+2);i++){
    const id=j*w+i,q=pos(id),l=Math.hypot(p.x-q.x,p.y-q.y);
    if(l<d&&recta(p,q,map)){mejor=id;d=l}
   }
   return mejor;
  };
  const src=cerca(inicio),dst=cerca(fin);
  if(src<0||dst<0)return[];
  const abiertos=new Set([src]), g=new Float64Array(w*h).fill(Infinity), anterior=new Int32Array(w*h).fill(-1), done=new Uint8Array(w*h);
  g[src]=0;
  const meta=pos(dst),heur=i=>{const p=pos(i);return Math.hypot(p.x-meta.x,(p.y-meta.y)/DY)};
  while(abiertos.size){
   let id=-1,best=Infinity;
   for(const z of abiertos){const score=g[z]+heur(z);if(score<best){best=score;id=z}}
   if(id===dst){
    const sec=[fin];let i=dst;
    while(i>=0){sec.push(pos(i));i=anterior[i]}
    sec.reverse();
    const limpia=[];let punto=inicio;
    for(let i=0;i<sec.length;){
     let j=i;
     for(let k=i+1;k<sec.length;k++){if(!recta(punto,sec[k],map))break;j=k}
     punto=sec[j];limpia.push(punto);i=j+1;
    }
    return limpia;
   }
   abiertos.delete(id);done[id]=1;
   const ix=id%w,iy=Math.floor(id/w),p=pos(id);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if((!dx&&!dy)||ix+dx<0||ix+dx>=w||iy+dy<0||iy+dy>=h)continue;
    const next=id+dx+dy*w;if(done[next])continue;
    const q=pos(next);if(!recta(p,q,map))continue;
    const costo=g[id]+PASO*Math.hypot(dx,dy/DY);
    if(costo<g[next]){g[next]=costo;anterior[next]=id;abiertos.add(next)}
   }
  }
  return [];
 }
 return {DY,clamp,estaLibre,recta,buscar};
})();
