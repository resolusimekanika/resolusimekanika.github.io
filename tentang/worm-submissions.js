'use strict';
(() => {
  const form=document.getElementById('worm-form');
  if(!form) return;
  const ENDPOINT='https://worm-submissions.mechanicalresolution.workers.dev';
  const SITE_KEY='0x4AAAAAAGbzDKHhmoSDwPtF';
  const fields=document.getElementById('worm-fields');
  const files=document.getElementById('worm-files');
  const summary=document.getElementById('worm-file-summary');
  const status=document.getElementById('worm-status');
  const progress=document.getElementById('worm-progress');
  const retry=document.getElementById('worm-retry');
  const translations={
    checking:['Memeriksa ketersediaan pengiriman…','Checking submission availability…'],
    ready:['Siap menerima dokumentasi.','Ready to receive documentation.'],
    unavailable:['Pengiriman belum tersedia. Silakan coba lagi nanti.','Submissions are not available yet. Please try again later.'],
    file_count:['Pilih 1–5 berkas.','Choose 1–5 files.'],
    too_large:['Total berkas melebihi 40 MB.','The files exceed the 40 MB total limit.'],
    invalid_file:['Jenis berkas tidak didukung atau berkas kosong.','Unsupported or empty file.'],
    invalid_fields:['Periksa kembali informasi yang dimasukkan.','Please check the information entered.'],
    permission:['Mohon konfirmasi izin untuk membagikan materi.','Please confirm permission to share the material.'],
    verification:['Verifikasi gagal atau kedaluwarsa. Silakan kirim ulang.','Verification failed or expired. Please submit again.'],
    verification_unavailable:['Verifikasi belum tersedia. Coba lagi.','Verification is temporarily unavailable. Try again.'],
    verifying:['Memverifikasi pengiriman…','Verifying submission…'],
    uploading:['Mengunggah berkas asli…','Uploading original files…'],
    saving:['Menyimpan kiriman…','Saving submission…'],
    success:['Terima kasih! Kiriman diterima untuk ditinjau.','Thank you! Your submission has been received for review.'],
    error:['Pengiriman tidak berhasil dikonfirmasi. Coba lagi jika diperlukan.','Submission could not be confirmed. Retry if needed.']
  };
  let current='checking', detail='', widget=null, pending=null, busy=false, ready=false;
  const ext=/\.(jpe?g|png|gif|webp|heic|heif|tiff?|mp4|mov|m4v|webm|avi)$/i;
  function lang(){return document.documentElement.lang==='en'?1:0;}
  function renderStatus(){status.textContent=(translations[current]||translations.error)[lang()]+(detail?' '+detail:'');}
  function say(key,extra=''){current=key;detail=extra;renderStatus();}
  function count(){
    const selected=Array.from(files.files);
    const bytes=selected.reduce((n,f)=>n+f.size,0);
    summary.textContent=selected.length?selected.length+(lang()?' file(s) · ':' berkas · ')+(bytes/1e6).toFixed(2)+' MB':'';
  }
  function finish(key,extra=''){
    pending=null;busy=false;fields.disabled=!ready;progress.hidden=true;
    if(widget!==null) {try {window.turnstile.reset(widget);} catch{}}
    say(key,extra);
  }
  function send(token){
    if(!pending||!busy)return;
    const data=pending; pending=null;
    const xhr=new XMLHttpRequest();
    xhr.open('POST',ENDPOINT+'/submit',true);
    xhr.timeout=600000;
    xhr.setRequestHeader('X-Turnstile-Token',token);
    progress.value=0;progress.hidden=false;say('uploading');
    xhr.upload.onprogress=e=>{
      if(e.lengthComputable) progress.value=Math.round(e.loaded/e.total*100);
      else progress.removeAttribute('value');
    };
    xhr.upload.onload=()=>{progress.value=100;say('saving');};
    xhr.onload=()=>{
      let result;try{result=JSON.parse(xhr.responseText);}catch{}
      if(xhr.status===201&&result?.ok===true&&typeof result.id==='string'){
        form.reset();count();finish('success',result.id);
      }else{
        finish(result?.code&&translations[result.code]?result.code:(xhr.status===413?'too_large':'error'));
      }
    };
    xhr.onerror=xhr.ontimeout=xhr.onabort=()=>finish('error');
    xhr.send(data);
  }
  async function loadTurnstile(){
    if(window.turnstile)return;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async=true;
      script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
    });
    if(!window.turnstile)throw new Error('widget unavailable');
  }
  async function check(){
    if(busy||ready)return;
    retry.hidden=true;fields.disabled=true;say('checking');
    try{
      const response=await fetch(ENDPOINT+'/health',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      const data=await response.json();
      if(!response.ok||!data.ok||data.service!=='worm-submissions'||data.version!==1)throw new Error('not deployed');
      await loadTurnstile();
      widget=window.turnstile.render('#worm-turnstile',{
        sitekey:SITE_KEY,action:'worm_submission',theme:'light',size:'flexible',
        appearance:'interaction-only',execution:'execute','response-field':false,
        callback:send,
        'error-callback':()=>{if(busy&&pending)finish('verification');},
        'expired-callback':()=>{if(busy&&pending)finish('verification');},
        'timeout-callback':()=>{if(busy&&pending)finish('verification');}
      });
      if(widget==null)throw new Error('widget unavailable');
      ready=true;fields.disabled=false;say('ready');
    }catch{say('unavailable');retry.hidden=false;}
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!ready||busy||widget===null)return;
    const chosen=Array.from(files.files);
    if(chosen.length<1||chosen.length>5){say('file_count');return;}
    if(chosen.some(f=>!f.size||!ext.test(f.name))){say('invalid_file');return;}
    if(chosen.reduce((n,f)=>n+f.size,0)>40000000){say('too_large');return;}
    if(!form.elements.permission.checked){say('permission');return;}
    if(!form.checkValidity()){say('invalid_fields');form.reportValidity();return;}
    pending=new FormData(form);busy=true;fields.disabled=true;say('verifying');
    try{window.turnstile.reset(widget);window.turnstile.execute(widget);}catch{finish('verification');}
  });
  files.addEventListener('change',count);
  retry.addEventListener('click',check);
  window.addEventListener('site-language-change',()=>{renderStatus();count();});
  check();
})();
