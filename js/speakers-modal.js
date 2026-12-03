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
if(location.hash==='#speakers')open();
})();