
const portada=document.querySelector('#perripet-portada');
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==portada?.contentWindow||e.data?.type!=='perripet-remake-iniciar')return;
 portada.remove();document.querySelector('#root').inert=false;
 if(window.parent!==window)window.parent.postMessage({type:'perripet-iniciado'},location.origin);
});
