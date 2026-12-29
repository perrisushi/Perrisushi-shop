'use strict';
window.PerriMarcha=(()=>{
 const atlas=new Image();atlas.src='viajero-marcha-2x.png';
 const datos={"tile":[52,68],"anchor":[26,64],"order":["down","left","right","up","down-left","down-right","up-left","up-right"],"rects":{"down":[[0,0,52,68],[52,0,52,68],[104,0,52,68],[156,0,52,68],[208,0,52,68]],"left":[[0,68,52,68],[52,68,52,68],[104,68,52,68],[156,68,52,68],[208,68,52,68]],"right":[[0,136,52,68],[52,136,52,68],[104,136,52,68],[156,136,52,68],[208,136,52,68]],"up":[[0,204,52,68],[52,204,52,68],[104,204,52,68],[156,204,52,68],[208,204,52,68]],"down-left":[[0,272,52,68],[52,272,52,68],[104,272,52,68],[156,272,52,68],[208,272,52,68],[260,272,52,68],[312,272,52,68],[364,272,52,68],[416,272,52,68]],"down-right":[[0,340,52,68],[52,340,52,68],[104,340,52,68],[156,340,52,68],[208,340,52,68],[260,340,52,68],[312,340,52,68],[364,340,52,68],[416,340,52,68]],"up-left":[[0,408,52,68],[52,408,52,68],[104,408,52,68],[156,408,52,68],[208,408,52,68],[260,408,52,68],[312,408,52,68],[364,408,52,68],[416,408,52,68]],"up-right":[[0,476,52,68],[52,476,52,68],[104,476,52,68],[156,476,52,68],[208,476,52,68],[260,476,52,68],[312,476,52,68],[364,476,52,68],[416,476,52,68]]}};
 const arriba=[80,160,260,360,460,560,640,700];
 function variante(frames,distancia,anda,cara){
  if(!anda)return 0;
  const fase=(Math.max(0,distancia)%46)/46;
  if(cara==='up-left'||cara==='up-right')return 1+arriba.findIndex(fin=>fase*700<fin);
  return 1+Math.min(frames.length-2,Math.floor(fase*(frames.length-1)));
 }
 const lista=()=>atlas.complete&&atlas.naturalWidth===468&&atlas.naturalHeight===544;
 function dibujar(ctx,x,y,cara,d,a){
  const frames=datos.rects[cara]??datos.rects.down;
  const [sx,sy,w,h]=frames[variante(frames,d,a,cara)];
  ctx.save();ctx.imageSmoothingEnabled=false;
  ctx.drawImage(atlas,sx,sy,w,h,(Math.round(x*2)-datos.anchor[0])/2,(Math.round(y*2)-datos.anchor[1])/2,w/2,h/2);
  ctx.restore();
 }
 return Object.freeze({lista,dibujar});
})();
