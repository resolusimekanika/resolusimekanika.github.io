// WORM submissions — Cloudflare Worker (ES module).
// Required bindings: WORM_BUCKET (private R2), TURNSTILE_SECRET (secret).
const ORIGIN = 'https://resolusimekanika.github.io';
const HOST = 'resolusimekanika.github.io';
const MAX_BYTES = 40000000;
const MAX_FILES = 5;
const MIME = {
  jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',
  webp:'image/webp',heic:'image/heic',heif:'image/heif',
  tif:'image/tiff',tiff:'image/tiff',mp4:'video/mp4',mov:'video/quicktime',
  m4v:'video/x-m4v',webm:'video/webm',avi:'video/x-msvideo'
};
const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Turnstile-Token',
  'Access-Control-Max-Age': '600',
  'Vary':'Origin', 'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff'
};
function reply(status, data) {
  return new Response(JSON.stringify(data), {
    status, headers: {...cors,'Content-Type':'application/json; charset=utf-8'}
  });
}
function bad(status, code) { return reply(status, {ok:false, code}); }
function cleanText(form, key, max, singleLine=false) {
  const v = form.get(key);
  if (v == null) return '';
  if (typeof v !== 'string' || v.length > max) throw new Error('invalid_fields');
  return (singleLine ? v.replace(/[\r\n\t]/g,' ') : v)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
}
function extension(name) { return name.toLowerCase().split('.').pop(); }
function safeName(name, ext) {
  const stem=name.slice(0,-ext.length-1).normalize('NFC')
    .replace(/[\/\\\u0000-\u001f\u007f<>:"|?*]/g,'_')
    .replace(/^\.+/,'').trim().slice(0,100);
  return (stem || 'documentation')+'.'+ext;
}
async function matchesHeader(file, ext) {
  const a=new Uint8Array(await file.slice(0,32).arrayBuffer());
  const ascii=(start,end)=>String.fromCharCode(...a.slice(start,end));
  const prefix=(...b)=>b.every((x,i)=>a[i]===x);
  if (ext==='jpg'||ext==='jpeg') return prefix(255,216,255);
  if (ext==='png') return prefix(137,80,78,71,13,10,26,10);
  if (ext==='gif') return ['GIF87a','GIF89a'].includes(ascii(0,6));
  if (ext==='webp') return ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
  if (ext==='tif'||ext==='tiff') return prefix(73,73,42,0)||prefix(77,77,0,42)||prefix(73,73,43,0)||prefix(77,77,0,43);
  if (ext==='webm') return prefix(26,69,223,163);
  if (ext==='avi') return ascii(0,4)==='RIFF'&&ascii(8,12)==='AVI ';
  // HEIF and current MP4/MOV use an ISO BMFF ftyp box.
  if (['heic','heif','mp4','mov','m4v'].includes(ext)) return ascii(4,8)==='ftyp' ||
    (ext==='mov' && ['moov','mdat','wide','free'].includes(ascii(4,8)));
  return false;
}
async function verify(token, env, ip) {
  const body=new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token});
  if (ip) body.set('remoteip',ip);
  const res=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body});
  if(!res.ok) throw new Error('verification_unavailable');
  const data=await res.json();
  return data.success===true && data.hostname===HOST && data.action==='worm_submission';
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    const origin=request.headers.get('Origin');
    const ready=Boolean(env.WORM_BUCKET && env.TURNSTILE_SECRET);
    if(request.method==='GET' && (url.pathname==='/health'||url.pathname==='/')) {
      if(origin && origin!==ORIGIN) return bad(403,'origin');
      return reply(ready?200:503,{ok:ready,service:'worm-submissions',version:1});
    }
    if(url.pathname!=='/submit') return bad(404,'not_found');
    if(origin!==ORIGIN) return bad(403,'origin');
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
    if(request.method!=='POST') return bad(405,'method');
    if(!ready) return bad(503,'unavailable');
    // Reject oversized or unbounded requests before reading the multipart payload.
    const rawLength=request.headers.get('Content-Length');
    if(!rawLength||!/^\d+$/.test(rawLength)) return bad(411,'length_required');
    const size=Number(rawLength);
    if(!Number.isSafeInteger(size)||size<=0||size>MAX_BYTES+128000) return bad(413,'too_large');
    if(!/^multipart\/form-data\s*;/i.test(request.headers.get('Content-Type')||'')) return bad(415,'invalid_fields');
    const token=request.headers.get('X-Turnstile-Token')||'';
    if(!token||token.length>2048) return bad(403,'verification');
    try {
      if(!await verify(token,env,request.headers.get('CF-Connecting-IP'))) return bad(403,'verification');
    } catch { return bad(503,'verification_unavailable'); }
    let form,name,location,notes,files;
    try {
      form=await request.formData();
      name=cleanText(form,'name',120,true);
      location=cleanText(form,'location',200,true);
      notes=cleanText(form,'notes',3000);
      files=form.getAll('files');
      if(form.get('permission')!=='yes') return bad(400,'permission');
      if(files.length<1||files.length>MAX_FILES) return bad(400,'file_count');
      if(files.some(file=>!(file instanceof File)||file.size===0||file.name.length>250)) return bad(400,'invalid_file');
      if(files.reduce((n,file)=>n+file.size,0)>MAX_BYTES) return bad(413,'too_large');
      for(const file of files) {
        const ext=extension(file.name);
        if(!Object.hasOwn(MIME,ext)||!await matchesHeader(file,ext)) return bad(415,'invalid_file');
      }
    } catch { return bad(400,'invalid_fields'); }
    const date=new Date().toISOString();
    const id=date.slice(0,10)+'_'+crypto.randomUUID();
    const prefix='incoming/'+id+'/';
    const written=[];
    const records=[];
    try {
      for(let i=0;i<files.length;i++) {
        const file=files[i],ext=extension(file.name);
        const filename=String(i+1).padStart(2,'0')+'_'+safeName(file.name,ext);
        const key=prefix+filename;
        written.push(key);
        const saved=await env.WORM_BUCKET.put(key,file,{httpMetadata:{contentType:MIME[ext],contentDisposition:'attachment'}});
        if(!saved) throw new Error('write_failed');
        records.push({originalName:file.name,storedName:filename,bytes:file.size,mediaType:MIME[ext]});
      }
      const metadata={id,submittedAt:date,name:name||'Anonymous',location,additionalInformation:notes,permissionToReviewAndPublish:true,files:records};
      const txt=['W O R M — community submission','Submission: '+id,'Date (UTC): '+date,'Name: '+metadata.name,'Location: '+location,'Permission to review and publish if selected: yes','','Additional information:',notes,'','Files:',...records.map(r=>r.storedName+' | original: '+JSON.stringify(r.originalName)+' | '+r.bytes+' bytes')].join('\n');
      written.push(prefix+'submission.txt');
      if(!await env.WORM_BUCKET.put(prefix+'submission.txt',txt,{httpMetadata:{contentType:'text/plain; charset=utf-8',contentDisposition:'attachment'}})) throw new Error('write_failed');
      // JSON is written last: its presence identifies a complete submission.
      written.push(prefix+'submission.json');
      if(!await env.WORM_BUCKET.put(prefix+'submission.json',JSON.stringify(metadata,null,2),{httpMetadata:{contentType:'application/json',contentDisposition:'attachment'}})) throw new Error('write_failed');
      return reply(201,{ok:true,id});
    } catch {
      try { await env.WORM_BUCKET.delete(written); } catch { /* inspect incomplete prefixes in R2 */ }
      return bad(503,'storage_error');
    }
  }
};
