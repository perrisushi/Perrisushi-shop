'use strict';
window.PortalSalida=(()=>{
 const x=240,y=257,rx=16,ry=7;
 const ox=18,oy=21,cx=x,cy=y-17;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),tau=2*Math.PI;
 const panel=document.createElement('canvas');
 panel.width=2*ox+1;panel.height=2*oy+1;
 const ink=panel.getContext('2d',{alpha:true});
 const palette=[[36,15,67],[47,20,91],[65,24,124],[87,31,162],[109,45,192],[136,64,222],[162,85,242],[186,118,251],[224,173,255]];
 const points=[];
 for(let j=0;j<panel.height;j++)for(let i=0;i<panel.width;i++){
  const v=(j-oy)/17.7,u=(i-ox+.11*(j-oy))/(11.3*(1-.09*v));
  const a=Math.atan2(v,u),r=Math.hypot(u,v)/(1+.043*Math.sin(5*a+.6)+.026*Math.cos(9*a-.7));
  const salt=(Math.sin(i*12.9898+j*78.233)*43758.5453)%1;
  points.push({r,a,salt});
 }
 let cached=-1;
 function toca(px,py){return ((px-x)/rx)**2+((py-y)/ry)**2<=1}
 function apunta(px,py){return ((px-cx)/16)**2+((py-cy)/20)**2<=1||toca(px,py)}
 function dibujar(ctx,t){
  const step=reduce.matches?0:Math.floor((t%2800)/2800*70);
  if(step!==cached){
   cached=step;
   const phase=step*tau/70, frame=ink.createImageData(panel.width,panel.height);
   points.forEach(({r,a,salt},k)=>{
    if(r>1.17)return;
    const ring=2*a+r*13.8+phase+.62*Math.sin(3*a+4*r);
    const wave=Math.pow(.5+.5*Math.sin(ring),2.1);
    const broad=.5+.5*Math.cos(a+.51);
    const highlights=Math.pow(.5+.5*Math.cos(3*a-phase+1.1),3);
    const border=Math.max(0,1-Math.abs(r-.965)*10);
    const edge=(.24+.52*highlights)*border;
    const value=(.105+.60*wave+.077*broad+.035*salt)*(.63+.37*Math.min(1,r*2.7))+edge;
    const col=palette[Math.min(palette.length-1,Math.floor(value*palette.length))],o=k*4;
    frame.data[o]=col[0];frame.data[o+1]=col[1];frame.data[o+2]=col[2];
    frame.data[o+3]=r<.93?246:r<1.02?Math.round(250*Math.pow(Math.max(0,(1.055-r)/.125),.4)):Math.round(200*Math.max(0,1-(r-1.02)/.15)*(.23+.6*highlights));
   });
   ink.putImageData(frame,0,0);
   for(let i=0;i<7;i++){
    const a=phase+i*2.399963,dr=1.03+((i*13)%7)*.035;
    const px=Math.round(ox+12*dr*Math.cos(a)-1.9*Math.sin(a));
    const py=Math.round(oy+17.4*dr*Math.sin(a));
    const a2=.17+.68*Math.pow(.5+.5*Math.sin(a+i),2);
    ink.fillStyle='rgba(200,148,255,'+a2.toFixed(2)+')';
    ink.fillRect(px,py,i%3===0?2:1,1);
   }
  }
  ctx.save();ctx.translate(x,y+1);ctx.scale(17,5);
  const reflejo=ctx.createRadialGradient(0,0,0,0,0,1);
  reflejo.addColorStop(0,'#a374ff6b');reflejo.addColorStop(.52,'#8653ee36');reflejo.addColorStop(1,'#8653ee00');
  ctx.fillStyle=reflejo;ctx.fillRect(-1,-1,2,2);ctx.restore();
  ctx.drawImage(panel,cx-ox,cy-oy);
 }
 return {x,y,toca,apunta,dibujar};
})();
