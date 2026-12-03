(() => {
 const trigger=document.getElementById('carry-trigger'), modal=document.getElementById('carry-on'), full=document.getElementById('carry-full');
 const pages=[...modal.querySelectorAll('[data-carry-index]')], image=full.querySelector('img'), count=document.getElementById('carry-count');
 let index=0, overflow='', last=null;
 function open(){if(modal.open)return;overflow=document.body.style.overflow;modal.showModal();document.body.style.overflow='hidden';}
 function show(i){index=(i+pages.length)%pages.length;image.src=pages[index].href;image.alt=pages[index].querySelector('img').alt;count.textContent=(index+1)+' / '+pages.length;}
 trigger.addEventListener('click',e=>{e.preventDefault();open();});
 pages.forEach((a,i)=>a.addEventListener('click',e=>{e.preventDefault();last=a;show(i);full.showModal();}));
 modal.querySelector('.carry-close').addEventListener('click',()=>modal.close());
 full.querySelector('.carry-close').addEventListener('click',()=>full.close());
 document.getElementById('carry-prev').addEventListener('click',()=>show(index-1));
 document.getElementById('carry-next').addEventListener('click',()=>show(index+1));
 full.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));}});
 for(const d of [modal,full])d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(d===full||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();});
 full.addEventListener('close',()=>{image.removeAttribute('src');last?.focus({preventScroll:true});});
 modal.addEventListener('close',()=>{document.body.style.overflow=overflow;if(location.hash==='#carry-on')history.replaceState(null,'',location.pathname+location.search);trigger.focus({preventScroll:true});});
 function labels(){const en=document.documentElement.lang==='en';for(const d of [modal,full])d.querySelector('.carry-close').setAttribute('aria-label',en?'Close':'Tutup');document.getElementById('carry-prev').setAttribute('aria-label',en?'Previous page':'Halaman sebelumnya');document.getElementById('carry-next').setAttribute('aria-label',en?'Next page':'Halaman berikutnya');pages.forEach((a,i)=>a.setAttribute('aria-label',(en?'Enlarge page ':'Perbesar halaman ')+(i+1)));}
 window.addEventListener('site-language-change',labels);labels();
 if(location.hash==='#carry-on')open();
})();
