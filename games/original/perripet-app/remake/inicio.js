
const ayuda=document.querySelector('#ayuda'), boton=document.querySelector('.help'), escena=document.querySelector('.scene');
boton.addEventListener('click',()=>{ayuda.showModal();boton.setAttribute('aria-expanded','true')});
ayuda.querySelector('.close').addEventListener('click',()=>ayuda.close());
ayuda.addEventListener('close',()=>{boton.setAttribute('aria-expanded','false');boton.focus()});
ayuda.addEventListener('click',e=>{if(e.target!==ayuda)return;const r=ayuda.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)ayuda.close()});
function colocar(){const r=escena.getBoundingClientRect();ayuda.style.position='fixed';ayuda.style.maxHeight=Math.floor(r.height-18)+'px';ayuda.style.width=Math.floor(Math.min(730,r.width*(r.width<600?.94:.67)))+'px'}
colocar();addEventListener('resize',colocar);

document.querySelector('.start').addEventListener('click',e=>{e.preventDefault();if(parent!==window)parent.postMessage({type:'perripet-remake-iniciar'},location.origin)})
