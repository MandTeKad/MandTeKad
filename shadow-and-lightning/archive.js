(()=>{
 const form=document.querySelector('form'),field=form.querySelector('input'),button=form.querySelector('[type=submit]'),message=document.querySelector('[role=alert]');
 const picker=document.getElementById('importFile'),author=document.getElementById('private'),access=document.getElementById('access');
 const scope=new TextEncoder().encode('S&L / Reader / 7');
 let active=false,busy=false;
 const session='BroadcastChannel' in window?new BroadcastChannel('sl-pages-lock'):null;
 function lock(){if(active){document.body.replaceChildren();location.reload()}}
 session?.addEventListener('message',e=>{if(e.data==='lock')lock()});
 window.addEventListener('pagehide',e=>{if(active&&e.persisted)document.body.replaceChildren()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 function mode(){
  const personal=location.hash==='#author';
  if(active)return;
  author.hidden=!personal;access.hidden=personal;
  message.textContent='';field.value='';picker.value='';
 }
 mode();window.addEventListener('hashchange',mode);
 async function show(data,personal){
  const pack=await new Response(new Response(data).body.pipeThrough(new DecompressionStream('gzip'))).json();
  if((location.hash==='#author')!==personal)return;
  if(personal){
   history.replaceState(null,'','#originals');
   document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#file/"]');
    if(!link)return;
    event.preventDefault();event.stopImmediatePropagation();
    const [name,fragment]=link.getAttribute('href').slice(6).split('#');
    if(!Object.hasOwn(pack.originals,name))return;
    const data=Uint8Array.from(atob(pack.originals[name]),c=>c.charCodeAt(0));
    const pdf=name.endsWith('.pdf');
    const url=URL.createObjectURL(new Blob([data],{type:pdf?'application/pdf':'application/octet-stream'}));
    const a=document.createElement('a');a.href=url+(fragment?'#'+fragment:'');
    if(pdf){a.target='_blank';a.rel='noopener noreferrer'}else a.download=name;
    a.click();setTimeout(()=>URL.revokeObjectURL(url),180000)
   },true)
  }
  const sheet=document.createElement('style');sheet.textContent=pack.styles;
  const source=URL.createObjectURL(new Blob([pack.scripts],{type:'text/javascript'}));
  const js=document.createElement('script');js.src=source;
  js.onload=()=>URL.revokeObjectURL(source);
  js.onerror=()=>location.reload();
  document.querySelector('#welcome').remove();document.head.append(sheet);
  document.body.innerHTML=pack.body;
  active=true;document.getElementById('lock').onclick=()=>{session?.postMessage('lock');lock()};
  const toAuthor=document.getElementById('authorLink');
  if(toAuthor)toAuthor.onclick=e=>{e.preventDefault();location.hash='author';lock()};
  document.body.append(js);setTimeout(lock,12*60*60*1000)
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||active)return;
  busy=button.disabled=true;button.textContent='Opening…';message.textContent='';
  try{
   const secret=await crypto.subtle.importKey('raw',new TextEncoder().encode(field.value),'PBKDF2',false,['deriveKey']);
   const file=await fetch('./reader-v7.bin',{credentials:'omit'});
   if(!file.ok)throw Error();
   const data=new Uint8Array(await file.arrayBuffer());
   const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:data.slice(0,16),iterations:1000000,hash:'SHA-256'},secret,{name:'AES-GCM',length:256},false,['decrypt']);
   let plain;
   try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(16,28),additionalData:scope},key,data.slice(28))}
   catch{message.textContent='Incorrect password or damaged archive. Please try again.';field.focus();field.select();return}
   field.value='';await show(plain,false)
  }catch{message.textContent='Could not open this edition. Check your connection and try a recent browser.'}
  finally{busy=button.disabled=false;button.textContent='Open archive'}
 });
 picker.addEventListener('change',async()=>{
  if(busy||active||!picker.files?.length)return;
  busy=true;message.textContent='Opening author edition…';
  try{
   const file=picker.files[0];
   if(file.size>32000000)throw Error();
   const data=new Uint8Array(await file.arrayBuffer());
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
   if(digest!=='682114df1dd88f52cd2dbabe277f9d1fb9051f410820ceba1f680c73481804ba')throw Error();
   await show(data,true)
  }catch{message.textContent='Choose the current Author.sla file for this edition.'}
  finally{busy=false;picker.value=''}
 });
})();
