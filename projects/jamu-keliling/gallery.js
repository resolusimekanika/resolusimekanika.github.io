'use strict';
(() => {
 const links=[...document.querySelectorAll('#gallery .gallery-link')];
 const dialog=document.getElementById('jamu-lightbox'), image=dialog.querySelector('img');
 let active=0, previousFocus=null, previousOverflow='';
 function show(index){active=(index+links.length)%links.length; image.src=links[active].href;image.alt=links[active].querySelector('img').alt;document.getElementById('jamu-count').textContent=(active+1)+' / '+links.length;}
 links.forEach((link,index)=>link.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();previousFocus=link;show(index);previousOverflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';}));
 dialog.querySelector('.jamu-close').addEventListener('click',()=>dialog.close());
 dialog.querySelector('.jamu-prev').addEventListener('click',()=>show(active-1));
 dialog.querySelector('.jamu-next').addEventListener('click',()=>show(active+1));
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(active+(e.key==='ArrowRight'?1:-1));}});
 dialog.addEventListener('close',()=>{image.removeAttribute('src');document.body.style.overflow=previousOverflow;previousFocus?.focus({preventScroll:true});});
})();

/* Resolve only the exact original GIF filenames from the public source channel. */
(async()=>{const images=[...document.querySelectorAll('img[data-gif]')];try{const response=await fetch('https://api.are.na/v2/channels/jamu-keliling-selempangan-suara/contents?per=100');if(!response.ok)throw Error(response.status);const data=await response.json();for(const img of images){const b=data.contents?.find(x=>x.title===img.dataset.gif||x.generated_title===img.dataset.gif);const url=b?.attachment?.url||b?.image?.original?.url;if(!url)continue;img.addEventListener('load',()=>{img.closest('figure').hidden=false;},{once:true});img.src=url;}}catch(e){console.warn('Original Jamu Keliling GIFs could not be resolved',e);}})();
