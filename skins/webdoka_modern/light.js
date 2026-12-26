document.addEventListener('DOMContentLoaded',function(){
 const list=document.querySelector('#messagelist'),sidebar=document.querySelector('#folderlist-content');
 if(!list||!sidebar||!window.rcmail)return;
 const write=document.createElement('button');
 write.id='wd-write';write.type='button';write.textContent='Написать';
 write.onclick=()=>rcmail.command('compose','',write);
 sidebar.before(write);
 document.body.classList.add("wd-inbox");
 if(rcmail.env?.wd_modern_ui)return;
 const toggle=document.createElement('button');
 toggle.id='wd-width';toggle.type='button';
 write.after(toggle);
 const media=window.matchMedia('(min-width:1050px)');
 function wide(value){
 document.body.classList.toggle('wd-wide',value&&media.matches);
 toggle.textContent=value?'Предпросмотр':'Весь список';
 toggle.setAttribute('aria-pressed',String(!value));
 }
 toggle.onclick=()=>wide(!document.body.classList.contains('wd-wide'));
 media.addEventListener('change',()=>wide(media.matches));
 wide(true);
 function bindList(){
 if(rcmail.message_list)rcmail.message_list.addEventListener('select',function(){
 if(rcmail.message_list.get_selection().length===1&&media.matches)wide(false);
 });
 }
 if(rcmail.message_list)bindList();else rcmail.addEventListener('init',bindList);
});

;document.addEventListener('DOMContentLoaded',()=>{
 const rc=window.rcmail;
 if(!rc||rc.env.task!=='mail'||window!==top||(!document.querySelector('#messagelist')&&rc.env.action!=='show'))return;
 const native=rc.open_compose_step;
 let dock;
 rc.open_compose_step=function(params){
 if(dock){
 if(!params||!Object.keys(params).length){if(dock.classList.contains('mini'))dock.querySelector('strong').click();dock.querySelector('iframe').focus();return}

 }
 if(innerWidth<760||innerHeight<480)return native.apply(this,arguments);
 const url=new URL(rc.url('mail/compose',params),location.href);
 url.searchParams.set('_extwin','1');
 const previous=dock;
 if(previous)previous.style.visibility='hidden';
 const title=params?._reply_uid?(params._all?'Ответить всем':'Ответ'):(params?._forward_uid?'Пересылка':'Новое письмо');
 const panel=dock=document.createElement('section');
 panel.className='wd-compose';panel.id='wd-dock';if(previous)previous.removeAttribute('id');panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Новое письмо');
 panel.innerHTML='<header><strong>Новое письмо</strong><button title="Свернуть">−</button><button title="Развернуть">⤢</button><button title="Закрыть">×</button></header><iframe title="Редактор письма"></iframe>';
 panel.setAttribute('aria-label',title);
 panel.querySelector('strong').textContent=title;
 const frame=panel.querySelector('iframe'),[mini,max,exit]=panel.querySelectorAll('button');
 function remove(){panel.remove();if(dock===panel){dock=previous;while(dock&&!dock.isConnected)dock=dock.wdPrevious;if(dock){dock.id='wd-dock';dock.style.visibility='visible'}}}
 function fold(){const m=panel.classList.toggle('mini');mini.title=m?'Восстановить':'Свернуть';frame.inert=m}
 mini.onclick=fold;panel.querySelector('strong').onclick=fold;
 max.onclick=()=>{if(panel.classList.contains('mini'))fold();max.title=panel.classList.toggle('large')?'Уменьшить':'Развернуть'};
 exit.onclick=()=>{
 let dirty=true;
 try{const c=frame.contentWindow.rcmail;if(c&&c.gui_objects.messageform)dirty=!c.compose_skip_unsavedcheck&&c.cmp_hash!==c.compose_field_hash()}catch{}
 if(!dirty||confirm('Закрыть письмо? Несохранённые изменения пропадут. Чтобы сохранить их, нажмите «Отмена», затем «Сохранить» в редакторе.'))remove();
 };
 frame.onload=()=>{
 const win=frame.contentWindow;
 if(!win.rcmail||win.rcmail.env.action!=='compose')return;
 win.close=remove;
 win.rcmail.opener=()=>rc;
 win.document.documentElement.classList.add('wd-editor');
 };
 panel.wdPrevious=previous;frame.src=url.href;document.body.append(panel);
 };
});

;document.addEventListener('DOMContentLoaded',()=>{
 const pref=window.rcmail?.env?.wd_style;
 if(!pref)return;
 const [color,logo]=pref;
 const root=document.documentElement;
 const style=document.createElement('style');
 style.textContent=':root{--blue:'+color+';--active:color-mix(in srgb,var(--blue) 14%,white)}#layout .btn-primary,#layout .btn-success,#layout .custom-control-input:checked~.custom-control-label:before,#layout #wd-write,#layout #taskmenu a.compose{background-color:var(--blue)!important;border-color:var(--blue)!important}#layout #wd-width,#layout #mailboxlist li.selected>a,#layout .listing li.selected>a{color:var(--blue)!important;background:var(--active)!important}.wd-compose header{background:var(--active);color:var(--blue)}#layout #wd-write:hover,#layout .btn-primary:hover{filter:brightness(.91)}';
 root.style.setProperty('--blue',color);root.style.setProperty('--active','color-mix(in srgb,var(--blue) 14%,white)');root.classList.add('wd-personal');document.head.append(style);
 const brand=document.querySelector('#layout-menu #logo');
 const base=new URL('webdoka.png',document.querySelector('link[href*="webdoka_modern/light.css"]')?.href||location.href).href;
 function paint(img,value){
 if(!img)return;
 img.style.visibility=value==='hide'?'hidden':'visible';
 img.style.setProperty('content','normal','important');
 img.src=value?.startsWith('data:image/png;base64,')?value:base;
 }
 if(logo)paint(brand,logo);
 function bind(f){
 function update(){try{const d=f.contentDocument;if(d&&new URL(d.URL).pathname.endsWith('/webdoka_modern/watermark.html'))paint(d.querySelector('img'),logo)}catch{}}
 f.addEventListener('load',update);update();
 }
 if(logo)document.querySelectorAll('iframe').forEach(bind);
 const box=document.querySelector('#wd-custom');
 if(!box)return;
 const img=box.querySelector('img'),file=box.querySelector('[type=file]'),field=box.querySelector('[type=hidden]'),msg=box.querySelector('small');
 paint(img,logo);
 document.querySelectorAll('[name=_wd_color]').forEach(x=>x.onchange=()=>root.style.setProperty('--blue',x.value));
 let seq=0;
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{seq++;field.value=b.dataset.mode;file.value='';paint(img,field.value);msg.textContent='Нажмите «Сохранить», чтобы применить изменения.'});
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return;
 const n=++seq;
 try{
 if(!['image/png','image/jpeg'].includes(f.type)||f.size>2097152)throw Error();
 const bitmap=await createImageBitmap(f);
 if(n!==seq){bitmap.close();return}
 const canvas=document.createElement('canvas'),k=Math.min(1,240/Math.max(bitmap.width,bitmap.height));
 canvas.width=Math.max(1,Math.round(bitmap.width*k));canvas.height=Math.max(1,Math.round(bitmap.height*k));
 canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 field.value=canvas.toDataURL('image/png');paint(img,field.value);msg.textContent='Логотип готов. Нажмите «Сохранить».';
 }catch{file.value='';msg.textContent='Выберите корректный PNG или JPG до 2 МБ.'}
 };
});

;document.addEventListener('DOMContentLoaded',()=>{
 const logo=document.querySelector('#layout-menu #logo');
 if(!logo || logo.closest('a'))return;
 const a=document.createElement('a');
 a.href=wdLogoURL();a.rel='noopener noreferrer';a.target='_blank';a.title='Открыть '+a.hostname;a.setAttribute('aria-label',a.title);a.classList.add('wd-site-link');
 logo.before(a);a.append(logo);
});

function wdLogoURL(){
 try{
 const u=new URL(window.rcmail?.env?.wd_site||'https://webdoka.ru/');
 if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href;
 }catch{}
 return 'https://webdoka.ru/';
}

;document.addEventListener('DOMContentLoaded',()=>{
 const $=s=>document.querySelector(s),side=$('#layout-sidebar'),menu=$('#messagelist-header .task-menu-button'),folders=$('#messagelist-header .folders'),write=$('#wd-write');
 if(!side||!menu||!folders||!write)return;
 const close=side.querySelector('.back-list-button'),mask=document.createElement('button'),foot=document.createElement('div');
 mask.type='button';mask.className='wd-mask';mask.setAttribute('aria-label','Закрыть меню');
 foot.className='wd-links';
 for(const [key,label] of [['contacts','Контакты'],['settings','Настройки'],['mailu','Mailu'],['logout','Выход']]){
 const target=$('#taskmenu a.'+key);if(!target)continue;
 const b=document.createElement('button');b.type='button';b.textContent=label;b.className='wd-'+key;
 b.onclick=()=>{close.click();target.click()};foot.append(b);
 }
 side.append(foot);side.after(mask);mask.onclick=()=>close.click();
 menu.setAttribute('aria-controls','layout-sidebar');
 menu.addEventListener('click',event=>{
 if(!document.documentElement.classList.contains('layout-phone'))return;
 event.preventDefault();event.stopImmediatePropagation();folders.click();write.focus({preventScroll:true});
 },true);
 write.addEventListener('click',()=>{if(document.documentElement.classList.contains('layout-phone'))close.click()},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mask.offsetWidth&&!$('.popover.show'))close.click()});
 new MutationObserver(()=>menu.setAttribute('aria-expanded',String(!side.classList.contains('hidden')))).observe(side,{attributes:true,attributeFilter:['class']});
 document.body.classList.add('wd-mobile-nav');
});

// Mobile drawer gestures. Keep vertical scrolling and pinch zoom native.
;document.addEventListener('DOMContentLoaded',()=>{
 const light=document.body.classList.contains('wd-mobile-nav');
 const menu=document.querySelector(light?'#messagelist-header .task-menu-button':'.desk:not(.directory) #menu');
 const mask=document.querySelector(light?'.wd-mask':'.mobile-mask');
 if(!menu||!mask)return;
 let start=null;
 const cancel=()=>{start=null;document.removeEventListener('touchmove',move,true)};
 const capture={capture:true,passive:true};
 document.addEventListener('touchstart',e=>{
   cancel();
   if(e.touches.length!==1||window.visualViewport?.scale>1.01)return;
   const closing=!!mask.offsetWidth;
   const t=e.touches[0];
   if(!closing&&(!menu.offsetWidth||t.clientX>36))return;
   if(light?!document.documentElement.classList.contains('layout-phone'):!matchMedia('(max-width:1000px)').matches)return;
   if(e.target.closest('input,textarea,select,[contenteditable=true],.popover,.ui-dialog,.popupmenu')||
      Array.from(document.querySelectorAll('#quick,.popover.show,dialog[open],.modal.show,.ui-dialog,.popupmenu')).some(el=>el.offsetWidth&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&el.getBoundingClientRect().right>0&&el.getBoundingClientRect().left<innerWidth&&el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight))return;
   document.addEventListener('touchmove',move,{capture:true,passive:false});
   start={x:t.clientX,y:t.clientY,closing,id:t.identifier};
 },capture);
 function move(e){
   if(!start||e.touches.length!==1)return cancel();
   const t=e.touches[0], dx=(t.clientX-start.x)*(start.closing?-1:1),dy=Math.abs(t.clientY-start.y);
   if(Math.max(Math.abs(dx),dy)<8)return;
   if(dx<dy*1.5||dx<=0)return cancel();
   if(e.cancelable)e.preventDefault();
 }
 document.addEventListener('touchcancel',cancel,capture);
 document.addEventListener('touchend',e=>{
   const s=start;cancel();
   if(!s||e.touches.length||s.closing!==!!mask.offsetWidth)return;
   const t=e.changedTouches[0], dx=(t.clientX-s.x)*(s.closing?-1:1);
   if(t.identifier!==s.id||dx<52||dx<Math.abs(t.clientY-s.y)*1.5)return;
   if(e.cancelable)e.preventDefault();
   (s.closing?mask:menu).click();
 },{capture:true,passive:false});
});


;document.addEventListener('DOMContentLoaded',()=>{
 const field=document.querySelector('body.task-addressbook #searchform,body.action-compose #recipient-dialog #searchform');
 if(!field||!window.rcmail)return;
 const live=()=>window.rcmail.env.wd_modern_ui || (window.rcmail.task==='addressbook' && document.documentElement.classList.contains('layout-phone'));
 const groups=document.querySelector('#layout-list .back-sidebar-button.folders');
 if(groups)groups.classList.add('wd-groups');
 let timer;
 function stop(){clearTimeout(timer)}
 function schedule(e){
   stop();
   if(!live()||e.isComposing)return;
   const query=field.value;
   function run(){
     if(!live()||field.value!==query||!field.offsetWidth)return;
     if(rcmail.busy){timer=setTimeout(run,150);return}
     rcmail.command(query.trim()?'search':'reset-search');
   }
   timer=setTimeout(run,300);
 }
 field.addEventListener('input',schedule);
 field.addEventListener('compositionstart',stop);
 field.addEventListener('compositionend',schedule);
 field.form?.addEventListener('submit',stop,true);
 field.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='Escape')stop()});
});

;document.addEventListener('DOMContentLoaded',()=>{
 const field=document.querySelector('body.task-mail #mailsearchform,body.desk:not(.directory) input#search');
 const rc=window.rcmail;
 if(!field||!rc||!document.querySelector('#messagelist'))return;
 let timer;
 const stop=()=>clearTimeout(timer);
 function schedule(event){
   stop();
   if(event.isComposing)return;
   const value=field.value,folder=rc.env.mailbox;
   function run(){
     if(field.value!==value||folder!==rc.env.mailbox||!field.offsetWidth)return;
     if(rc.busy){timer=setTimeout(run,120);return}
     if(Array.from(value.trim()).length>=2)rc.command('search');
     else if(rc.env.search_request||rc.env.qsearch){
       rc.command('reset-search');
       field.value=value;
     }
   }
   timer=setTimeout(run,500);
 }
 field.addEventListener('input',schedule);
 field.addEventListener('compositionstart',stop);
 field.addEventListener('compositionend',schedule);
 field.form?.addEventListener('submit',stop,true);
 field.addEventListener('keydown',e=>{
   if(e.key==='Escape'||(e.key==='Enter'&&!e.isComposing&&!rc.busy))stop();
 });
});

;document.addEventListener('DOMContentLoaded',()=>{
 const field=document.querySelector('body.task-mail #mailsearchform,body.desk:not(.directory) input#search');
 const rc=window.rcmail;
 if(!field||!rc||!document.querySelector('#messagelist'))return;
 let select=document.querySelector('#s_scope');
 if(!select){
   select=document.createElement('select');
   select.setAttribute('aria-label','Область поиска');
   select.style.cssText='max-width:22vw;min-width:0;font:inherit;color:inherit;background:inherit;border:1px solid #94a3b8;border-radius:8px;height:34px';
   for(const [key,name] of [['all','Все папки'],['base','Текущая папка'],['sub','Эта и вложенные папки']])select.add(new Option(name,key));
   field.closest('header').querySelector('#mode').before(select);
 }
 let choice=rc.env.search_request?rc.env.search_scope||'base':'all';
 function sync(){select.value=choice;rc.set_searchscope(choice)}
 select.addEventListener('change',()=>{choice=select.value;sync()});
 field.addEventListener('input',sync);
 field.addEventListener('focus',sync);
 document.addEventListener('click',e=>{if(e.target.closest('.searchbar .options'))sync()},true);
 rc.addEventListener('beforesearch',sync);
 sync();
});

