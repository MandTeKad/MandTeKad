(()=>{
 const check='https://shadow-and-lightning-lore.breezyjuice17.chatgpt.site/pages/reader-v6';
 const form=document.querySelector('form'),field=form.querySelector('input'),button=form.querySelector('[type=submit]'),message=document.querySelector('[role=alert]');
 const scope=new TextEncoder().encode('github-pages/mandtekad/shadow-and-lightning/reader-v6');
 let active=false;
 const session='BroadcastChannel' in window?new BroadcastChannel('sl-pages-lock'):null;
 function lock(){if(active){document.body.replaceChildren();location.reload()}}
 session?.addEventListener('message',e=>{if(e.data==='lock')lock()});
 window.addEventListener('pagehide',e=>{if(active&&e.persisted)document.body.replaceChildren()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 const options={credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'};
 const backup=document.querySelector('#backup');
 function connectionError(){
  message.textContent='The password service is unavailable. Try again or use the backup reader.';
  backup.hidden=false;backup.href='https://shadow-and-lightning-lore.breezyjuice17.chatgpt.site/'+location.hash
 }
 fetch(check,options).then(async r=>{
  if(!r.ok||await r.text()!=='ready')throw Error();
  if(!active)form.dataset.service='ready'
 }).catch(()=>{if(!active)connectionError()});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(button.disabled||active)return;
  button.disabled=true;button.textContent='Opening…';message.textContent='';backup.hidden=true;
  try{
   const res=await fetch(check,{...options,method:'POST',body:new URLSearchParams({pass:field.value})});
   if(res.status===401||res.status===429){
    message.textContent=res.status===401?'Incorrect password. Please try again.':'Too many attempts. Try again in a minute.';
    field.focus();field.select();return
   }
   if(!res.ok)throw Error();
   field.value='';
   const raw=Uint8Array.from(atob(await res.text()),c=>c.charCodeAt(0));
   const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);raw.fill(0);
   const file=await fetch('./reader-v6.bin',{credentials:'omit'});
   if(!file.ok)throw Error();
   const data=new Uint8Array(await file.arrayBuffer());
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:scope},secret,data.slice(12));
   const pack=await new Response(new Response(plain).body.pipeThrough(new DecompressionStream('gzip'))).json();
   const sheet=document.createElement('style');sheet.textContent=pack.styles;
   const source=URL.createObjectURL(new Blob([pack.scripts],{type:'text/javascript'}));
   const js=document.createElement('script');js.src=source;
   js.onload=()=>URL.revokeObjectURL(source);
   js.onerror=()=>location.reload();
   document.querySelector('#welcome').remove();document.head.append(sheet);
   document.body.innerHTML=pack.body;
   active=true;document.getElementById('lock').onclick=()=>{session?.postMessage('lock');lock()};
   document.body.append(js);
   setTimeout(lock,12*60*60*1000)
  }catch{connectionError()}
  finally{button.disabled=false;button.textContent='Open archive'}
 });
})();
