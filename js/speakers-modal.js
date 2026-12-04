(() => {
const trigger=document.getElementById('speakers-trigger'),dialog=document.getElementById('speakers'),close=dialog.querySelector('.speakers-close');
let overflow='';
function open(){if(dialog.open)return;overflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';}
trigger.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();open();});
close.addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
dialog.addEventListener('close',()=>{document.body.style.overflow=overflow;if(location.hash==='#speakers')history.replaceState(null,'',location.pathname+location.search);trigger.focus({preventScroll:true});});
function label(){close.setAttribute('aria-label',document.documentElement.lang==='en'?'Close':'Tutup');}
window.addEventListener('site-language-change',label);label();

const full=document.getElementById('speakers-full'), fullPhoto=full.querySelector('.speakers-full-photo'), zooms=[...dialog.querySelectorAll('.speakers-zoom')], photos=zooms.map(b=>b.querySelector('img'));
let index=0, opener=null, request=0;
async function render(i){
 index=(i+photos.length)%photos.length;
 const source=photos[index], token=++request;
 fullPhoto.alt=source.alt;
 fullPhoto.classList.toggle('mirrored',getComputedStyle(source).transform!=='none');
 if(source.getAttribute('src'))fullPhoto.src=source.src;else fullPhoto.removeAttribute('src');
 full.querySelector('.speakers-count').textContent=(index+1)+' / '+photos.length;
 try {
 const info=arenaImageInfo(await arenaBlock(source.dataset.arenaBlock));
 if(info&&info.original&&full.open&&token===request)fullPhoto.src=info.original;
 }catch(e){console.warn('Could not load original speaker photograph',e);}
}
zooms.forEach((button,i)=>button.addEventListener('click',()=>{opener=button;full.showModal();render(i);}));
full.querySelector('.speakers-full-close').addEventListener('click',()=>full.close());
full.querySelector('.speakers-prev').addEventListener('click',()=>render(index-1));
full.querySelector('.speakers-next').addEventListener('click',()=>render(index+1));
full.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();render(index+(e.key==='ArrowLeft'?-1:1));}});
full.addEventListener('click',e=>{if(e.target===full)full.close();});
full.addEventListener('close',()=>{request++;fullPhoto.removeAttribute('src');if(opener)opener.focus({preventScroll:true});});
function fullLabels(){const en=document.documentElement.lang==='en';zooms.forEach(b=>b.setAttribute('aria-label',en?'View photograph fullscreen':'Lihat foto layar penuh'));full.querySelector('.speakers-full-close').setAttribute('aria-label',en?'Close':'Tutup');full.querySelector('.speakers-prev').setAttribute('aria-label',en?'Previous photograph':'Foto sebelumnya');full.querySelector('.speakers-next').setAttribute('aria-label',en?'Next photograph':'Foto berikutnya');}
window.addEventListener('site-language-change',fullLabels);fullLabels();

if(location.hash==='#speakers')open();
})();