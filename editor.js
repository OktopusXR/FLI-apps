'use strict';
const $=id=>document.getElementById(id);
const endpoint='https://api.github.com/repos/OktopusXR/FLI-apps/contents/contenido.json';
const storage='FLI-apps:draft:1';
const names={header:'Menú',hero:'Portada',problema:'El desafío',solucion:'Solución',fascia:'FASCIA',ecosistema:'Ecosistema',dispositivos:'Dispositivos',station:'Station',inteligencia:'Inteligencia',roadmap:'Hoja de ruta',fundador:'Fundador',contacto:'Contacto',footer:'Pie de página'};
const message=s=>$('status').textContent=s;
const sessionKey='FLI-apps:github';
const logout=document.createElement('button');
logout.textContent='Olvidar token';
document.querySelector('nav').prepend(logout);
function sessionToken(){
 try{return sessionStorage.getItem(sessionKey)||''}catch{return ''}
}
function syncSession(){
 const active=!!sessionToken();
 logout.hidden=$('active').hidden=!active;
 $('credentials').hidden=active;
}
function forget(){
 sessionStorage.removeItem(sessionKey);
 $('remember').checked=false;
 syncSession();
}
logout.onclick=forget;
syncSession();
window.initEditor=async(fields,render)=>{
 let sha,base,data,stale=false;
 try{
  const response=await fetch(endpoint+'?ref=main',{cache:'no-store'});
  if(!response.ok)throw Error();
  const file=await response.json();
  sha=file.sha;
  base=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))));
 }catch{
  try{base=await (await fetch('contenido.json')).json()}
  catch{return message('No se pudo cargar el contenido. Recarga la página.')}
 }
 let draft;
 try{draft=JSON.parse(localStorage.getItem(storage))}catch{}
 data=draft?.data||structuredClone(base);
 stale=!!draft&&draft.sha!==sha;
 const sections=$('sections'),lang=$('lang'),box=$('fields');
 for(const group of new Set(fields.map(f=>f.group)))sections.add(new Option(names[group]||group,group));
 function refresh(){
  render(data,lang.value);
  const dirty=JSON.stringify(base)!==JSON.stringify(data);
  const invalid=fields.find(f=>f.valid&&!f.valid(data[f.key]?.es||''));
  $('publish').disabled=!dirty||!!invalid||!sha||stale;
  $('reset').disabled=!dirty&&!stale;
  let saved=true;
  try{
   if(dirty||stale)localStorage.setItem(storage,JSON.stringify({sha:stale?draft.sha:sha,data}));
   else localStorage.removeItem(storage);
  }catch{saved=false}
  message(stale?'El sitio cambió. Copia tus cambios y descarta el borrador antes de editar.':
   invalid?'Revisa la URL en '+names[invalid.group]:
   !sha?'Sin conexión con GitHub. Recarga para publicar.':
   !dirty?'Sin cambios pendientes':saved?'Borrador guardado en este navegador':'Borrador solo en memoria');
 }
 function show(){
  box.replaceChildren();
  refresh();
  const list=fields.filter(f=>f.group===sections.value);
  document.querySelector('iframe').contentDocument.getElementById('site-nav').classList.toggle('open',sections.value==='header'); const focus=f=>f.el.scrollIntoView({block:'center'});
  list[0].el.closest('header,section,footer').scrollIntoView();
  for(const f of list){
   const key=f.type?'es':lang.value;
   const label=document.createElement('label');
   label.textContent=f.type?f.type+' · '+f.label:({h1:'Título',h2:'Título',h3:'Subtítulo',a:'Botón o enlace',p:'Párrafo'}[f.el.localName]||'Texto');
   const input=document.createElement(f.type?'input':'textarea');
   input.value=data[f.key]?.[key]??f[key];
   if(f.type)input.placeholder=f.type==='YouTube'?'https://www.youtube-nocookie.com/embed/ID':'URL HTTPS · vacío restaura el original';
   else input.rows=Math.min(9,Math.ceil(input.value.length/36)+1);
   input.onfocus=()=>focus(f);
   input.oninput=()=>{
    const v=f.type?input.value.trim():input.value;
    data[f.key]??={};
    if(v===f[key]||f.type&&!v)delete data[f.key][key];
    else data[f.key][key]=v;
    if(!Object.keys(data[f.key]).length)delete data[f.key];
    input.style.borderColor=f.valid&&!f.valid(v)?'red':'';
    refresh();
   };
   label.append(input);box.append(label);
  }
  box.scrollTop=0;
 }
 sections.onchange=lang.onchange=show;
 $('reset').onclick=()=>{
  if(confirm('¿Descartar todos los cambios locales en ambos idiomas?')){
   stale=false;data=structuredClone(base);show();
  }
 };
 $('publish').onclick=()=>{syncSession();$('error').textContent='';$('modal').showModal()};
 $('cancel').onclick=()=>$('modal').close();
 $('modal').onclose=()=>{$('token').value=''};
 $('modal').oncancel=e=>{if($('send').disabled)e.preventDefault()};
 $('send').onclick=async()=>{
  const saved=sessionToken();
  const token=saved||$('token').value.trim();
  if(!token)return $('error').textContent='Ingresa el token.';
  $('token').value='';
  $('send').disabled=$('cancel').disabled=true;
  $('error').textContent='Publicando…';
  try{
   const bytes=new TextEncoder().encode(JSON.stringify(data,null,2)+'\n');
   const content=btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
   const result=await fetch(endpoint,{method:'PUT',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({branch:'main',sha,content,message:'Actualizar contenido de PAUSE'})});
   if(!result.ok){
    if(saved&&[401,403,404].includes(result.status))forget();
    $('error').textContent=result.status===409?'Hay una versión más reciente. Recarga para revisarla.':'GitHub rechazó la publicación ('+result.status+'). Revisa el token y sus permisos.';
    return;
   }
   sha=(await result.json()).content.sha;
   let failed=false;
   if(!saved&&$('remember').checked){
    try{sessionStorage.setItem(sessionKey,token);syncSession()}catch{failed=true}
   }
   base=structuredClone(data);refresh();$('modal').close();
   message(failed?'Publicado. El navegador bloqueó el guardado del token.':'Guardado en GitHub. El sitio se actualizará en unos minutos.');
  }catch{$('error').textContent='No se pudo confirmar la publicación. Revisa GitHub antes de reintentar.'}
  finally{$('send').disabled=$('cancel').disabled=false}
 };
 show();
};
$('preview').src='./index.html?editor=1';
