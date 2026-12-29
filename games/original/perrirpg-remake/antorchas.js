'use strict';
window.Antorchas=(()=>{
 const rw=23,rh=24,sc=2,top=22.5;
 const points=[{x:172.2,phase:0.22},{x:307.35,phase:2.61}];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const layer=document.createElement('canvas'), fade=document.createElement('canvas');
 layer.width=fade.width=rw*sc;layer.height=fade.height=rh*sc;
 const ink=layer.getContext('2d',{alpha:true}), mask=fade.getContext('2d',{alpha:true});
 const rg=mask.createRadialGradient(0,0,.49,0,0,1);
 rg.addColorStop(0,'#fff');rg.addColorStop(.71,'#ffffffec');rg.addColorStop(1,'#ffffff00');
 mask.translate(rw*sc*.5,rh*sc*.55);mask.scale(rw*sc*.5,rh*sc*.45);
 mask.fillStyle=rg;mask.fillRect(-1,-1,2,2);
 function dibujar(ctx,map,t,arena=false){
  if(reduce.matches||!map.complete||!map.naturalWidth)return;
  const sx=map.naturalWidth/480,sy=map.naturalHeight/270;
  const a=2*Math.PI*(t%3600)/3600;
  for(const torch of points){
   const left=torch.x+(arena?(torch.x<240?-4.5:4.5):0)-rw/2, q=torch.phase;
   ink.globalCompositeOperation='source-over';ink.clearRect(0,0,layer.width,layer.height);
   const wobble=Math.sin(3*a+q)*.68+Math.sin(5*a+q*2)*.32;
   const lift=Math.sin(4*a+q)*.58+Math.sin(7*a+q)*.23;
   ink.filter='brightness('+(1+.037*Math.sin(5*a+q)+.017*Math.sin(8*a+q))+')';
   for(let j=0;j<rh*sc;j++){
    const u=j/(rh*sc-1),tip=Math.max(0,Math.sin(Math.PI*u))*(1-u)**1.43;
    const dx=Math.round(4.4*sc*tip*(wobble+.28*Math.sin(7*a+q+u*5)))/sc;
    const dy=Math.round(3.0*sc*tip*lift)/sc;
    ink.drawImage(map,(left-dx)*sx,(top+j/sc+dy)*sy,rw*sx,sy/sc,0,j,rw*sc,1);
   }
   ink.filter='none';ink.globalCompositeOperation='destination-in';ink.drawImage(fade,0,0);
   ctx.drawImage(layer,left,top,rw,rh);
  }
 }
 return {dibujar};
})();
