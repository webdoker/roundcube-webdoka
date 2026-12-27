document.addEventListener('DOMContentLoaded',()=>{
 const menu=document.querySelector('#settings-menu');
 if(!menu)return;
 const mailuLink=document.querySelector('#taskmenu a.mailu, #taskmenu a.button-mailu, #taskmenu a[href*="/admin"]');
 if(!mailuLink)return;
 const adminRoot=(()=>{
   try{
     const path=new URL(mailuLink.getAttribute('href')||'/admin/',location.href).pathname;
     const at=path.indexOf('/admin');
     return at>=0?path.slice(0,at+6):'/admin';
   }catch{return '/admin'}
 })();
 const entry=document.createElement('li');
 entry.className='wd-mailbox';
 entry.innerHTML='<a href="./?_task=settings&amp;_wdaccount=1"><span>'+wdT('mailbox')+'</span></a>';
 menu.append(entry);
 if(new URLSearchParams(location.search).get('_wdaccount')!=='1')return;
 const list=document.querySelector('#layout-list'),content=document.querySelector('#layout-content');
 if(!list||!content)return;
 menu.querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'));
 entry.classList.add('selected');
 entry.firstChild.setAttribute('aria-current','page');
 const section=document.createElement('nav');
 section.className='wd-account';
 section.setAttribute('aria-label',wdT('mailbox'));
 list.querySelector('.header-title').textContent=wdT('mailbox');
 list.querySelector('.scroller').replaceChildren(section);
 const title=content.querySelector('.header-title');
 const frame=document.createElement('iframe');
 frame.id='wd-account-frame';
 content.querySelector('.iframe-wrapper').replaceChildren(frame);
 const sidebar=document.querySelector('#layout-sidebar');
 const onPhone=()=>document.documentElement.matches('.layout-phone,.layout-small');
 const showList=()=>{
   document.body.dataset.wdStep='list';
   sidebar.classList.add('hidden');
   list.classList.remove('hidden');
   content.classList.add('hidden');
 };
 entry.firstChild.onclick=e=>{
   e.preventDefault();
   if(onPhone())showList();
   else if(!document.documentElement.matches('.layout-large'))window.UI?.show_list();
 };
 const detail=()=>{
   if(!onPhone())return;
   document.body.dataset.wdStep='content';
   sidebar.classList.add('hidden');list.classList.add('hidden');content.classList.remove('hidden');
 };
 const intercept=(node,fn)=>{
   if(!node)return;
   const back=document.createElement('button');
   back.className='wd-account-back';back.type='button';
   back.setAttribute('aria-label',wdT('back'));back.textContent='←';
   node.before(back);
   back.onclick=fn;
 };
 intercept(content.querySelector('.back-list-button'),showList);
 intercept(list.querySelector('.back-sidebar-button'),()=>{
   document.body.dataset.wdStep='sidebar';list.classList.add('hidden');content.classList.add('hidden');sidebar.classList.remove('hidden');
 });
 const prefs=menu.querySelector('li.preferences a, a.preferences, li.settings a');
 if(prefs) prefs.addEventListener('click',e=>{
   e.preventDefault();e.stopImmediatePropagation();location.assign('./?_task=settings&_action=preferences');
 },true);
 let focus;
 const paths={
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 'shield-alt':'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-6',
 share:'M14 4l7 7-7 7v-4q-7 0-11 5 0-11 11-11z',
 reply:'M10 4l-7 7 7 7v-4q7 0 11 5 0-11-11-11z',
 key:'M21 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12L3 21m3-3 3 3m0-6 2 2',
 'mobile-alt':'M7 2h10q1 0 1 2v16q0 2-1 2H7q-1 0-1-2V4q0-2 1-2zM11 18h2'
 };
 const reveal=()=>frame.style.opacity='1';
 frame.onload=()=>{
   if(!frame.hasAttribute('src'))return;
   const doc=frame.contentDocument;
   if(!doc||!doc.location.pathname.startsWith(adminRoot)||!doc.querySelector('.content-wrapper'))return reveal();
   const css=doc.createElement('link');
   css.rel='stylesheet';css.href=new URL('account-frame.css',asset).href;
   css.onerror=reveal;css.onload=()=>{reveal();
     const block=focus&&doc.getElementById(focus)?.closest('.card');
     if(block){
       for(const key of ['displayed_name','spam_enabled','forward_enabled']){
         const card=doc.getElementById(key)?.closest('.card');
         if(card)card.hidden=card!==block;
       }
       block.classList.add('wd-current');doc.defaultView.scrollTo(0,0);
     }
   };
   doc.head.append(css);
 };
 const asset=document.querySelector('script[src*="/account.js"]').src;
 for(const [label,path,icon,id] of [
   [wdT('display_name'),'user/settings','user','displayed_name'],
   [wdT('password'),'user/password','lock'],
   [wdT('antispam'),'user/settings','shield-alt','spam_enabled'],
   [wdT('forwarding'),'user/settings','share','forward_enabled'],
   [wdT('autoresponder'),'user/reply','reply'],
   [wdT('access_tokens'),'token/list','key'],
   [wdT('devices'),'client','mobile-alt']
 ]){
   const a=document.createElement('a');
   a.href=adminRoot+'/'+path+(id?'#'+id:'');
   a.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[icon]+'"/></svg><span>'+label+'</span>';
   a.onclick=e=>{
     if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     e.preventDefault();
     if(a.hasAttribute('aria-current')&&frame.hasAttribute('src')){detail();return}
     focus=id;
     section.querySelectorAll('a').forEach(link=>link.removeAttribute('aria-current'));
     a.setAttribute('aria-current','page');
     frame.title=title.textContent=label;
     detail();
     frame.style.opacity='0';frame.src=adminRoot+'/'+path+'?wd_view='+icon;
   };
   section.append(a);
 }
 window.addEventListener('load',()=>{
   if(onPhone())showList();
   else{
     if(!document.documentElement.matches('.layout-large'))window.UI?.show_list();
     section.firstElementChild.click();
   }
 },{once:true});
});

window.addEventListener('load',()=>{
 setTimeout(()=>{
  const menu=document.querySelector('#settings-menu');
  if(!menu||menu.querySelector('.wd-mailu-settings'))return;
  const mailuLink=document.querySelector('#taskmenu a.mailu, #taskmenu a.button-mailu, #taskmenu a[href*="/admin"]');
  if(!mailuLink)return;
  let href='/admin/';
  try{
    const path=new URL(mailuLink.getAttribute('href')||'/admin/',location.href).pathname;
    const at=path.indexOf('/admin');
    href=(at>=0?path.slice(0,at+6):'/admin')+'/';
  }catch{}
  const li=document.createElement('li');
  li.className='wd-mailu-settings';
  const a=document.createElement('a');
  a.href=href;
  a.innerHTML='<span>'+wdT('mailu_settings')+'</span>';
  li.append(a);
  menu.append(li);
 },0);
});

document.addEventListener('DOMContentLoaded',()=>{
 const logo=document.querySelector('#layout-menu #logo')?.closest('a');
 if(logo){
   logo.setAttribute('href','./');
   logo.removeAttribute('target');
   logo.title=wdT('go_mail');
   logo.setAttribute('aria-label',logo.title);
 }
 const site=document.getElementById('wd-site');
 if(site){
   const row=site.closest('tr,.form-group');
   if(row&&!row.querySelector('#wd-custom'))row.remove();
   else{site.remove();document.querySelector('label[for="wd-site"]')?.remove()}
 }
});
