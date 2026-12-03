(() => {
 const trigger=document.getElementById('heavy-shell-trigger'), dialog=document.getElementById('heavy-shell'), video=dialog.querySelector('iframe'), close=dialog.querySelector('.carry-close');
 let overflow='';
 function open(){if(dialog.open)return;overflow=document.body.style.overflow;video.src=video.dataset.src;dialog.showModal();document.body.style.overflow='hidden';}
 trigger.addEventListener('click',e=>{e.preventDefault();open();});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 dialog.addEventListener('close',()=>{video.removeAttribute('src');document.body.style.overflow=overflow;if(location.hash==='#heavy-shell')history.replaceState(null,'',location.pathname+location.search);trigger.focus({preventScroll:true});});
 function label(){close.setAttribute('aria-label',document.documentElement.lang==='en'?'Close':'Tutup');}
 window.addEventListener('site-language-change',label);label();
 if(location.hash==='#heavy-shell')open();
})();
