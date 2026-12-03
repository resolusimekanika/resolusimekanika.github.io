'use strict';
(() => {
 const links=[...document.querySelectorAll('#gallery .gallery-link')];
 const dialog=document.getElementById('bowls-lightbox'), image=dialog.querySelector('img');
 let active=0, previousFocus=null, previousOverflow='';
 function show(index){active=(index+links.length)%links.length; image.src=links[active].href;image.alt=links[active].querySelector('img').alt;document.getElementById('bowls-count').textContent=(active+1)+' / '+links.length;}
 links.forEach((link,index)=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();previousFocus=link;show(index);previousOverflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';}));
 dialog.querySelector('.bowls-close').addEventListener('click',()=>dialog.close());
 dialog.querySelector('.bowls-prev').addEventListener('click',()=>show(active-1));
 dialog.querySelector('.bowls-next').addEventListener('click',()=>show(active+1));
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(active+(e.key==='ArrowRight'?1:-1));}});
 dialog.addEventListener('close',()=>{image.removeAttribute('src');document.body.style.overflow=previousOverflow;previousFocus?.focus({preventScroll:true});});
})();
