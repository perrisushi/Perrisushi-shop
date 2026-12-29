const ayuda=document.querySelector('.ayuda');
const ventana=document.querySelector('dialog');
ayuda.addEventListener('click',()=>ventana.showModal());
ventana.querySelector('.cerrar').addEventListener('click',()=>ventana.close());
ventana.addEventListener('click',e=>{if(e.target===ventana)ventana.close()});
ventana.addEventListener('close',()=>ayuda.focus());
