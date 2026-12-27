(function addAdminLink(){
 if(window!==top)return;
 const menu=document.querySelector('#taskmenu');
 const mailuLink=menu?.querySelector('a.button-mailu, a.mailu, a[href*="/admin"]');
 if(!menu||!mailuLink||menu.querySelector('a.wd-admin'))return;
 const link=document.createElement('a');
 link.className='wd-admin';
 link.href=mailuLink.href;
 link.title=wdT('admin');
 link.innerHTML='<span class="inner">'+wdT('admin')+'</span>';
 const folders=menu.querySelector('a.wd-folders');
 const contacts=menu.querySelector('a.contacts, a.addressbook');
 (folders||contacts||mailuLink).after(link);
})();
document.addEventListener('DOMContentLoaded',()=>{
 const menu=document.querySelector('#taskmenu'),group=menu?.querySelector('.special-buttons'),settings=menu?.querySelector('a.settings');
 if(!group||!settings)return;
 const rail=menu.closest("#layout-menu");
 if(rail)new ResizeObserver(()=>{if(rail.offsetWidth)group.style.setProperty("--wd-rail",rail.offsetWidth+"px")}).observe(rail);
 const marker=document.createComment('settings');
 settings.before(marker);
 const wide=matchMedia('(min-width:1050px)');
 const align=()=>{
   if(wide.matches)group.prepend(settings);
   else marker.after(settings);
 };
 align();wide.addEventListener('change',align);
 for(const a of [settings,...group.querySelectorAll('a.about,a.logout')]){
   const label=a.textContent.trim()||a.title;
   if(label){a.setAttribute('aria-label',label);a.title=label}
 }
});
document.addEventListener('DOMContentLoaded',()=>{
 const layout=document.querySelector('#layout'),rail=document.querySelector('#layout-menu'),side=document.querySelector('#layout-sidebar');
 if(!layout||!rail||!side?.querySelector('.footer #quotadisplay'))return;
 const desktop=matchMedia('(min-width:1050px)');
 const measure=()=>{
   const r=rail.getBoundingClientRect(),s=side.getBoundingClientRect();
   const active=desktop.matches&&r.width>0&&s.width>0;
   layout.classList.toggle('wd-storage',active);
   if(active){
     layout.style.setProperty('--wd-rail',r.width+'px');
     layout.style.setProperty('--wd-storage',s.right+'px');
   }
 };
 const observer=new ResizeObserver(measure);
 observer.observe(rail);observer.observe(side);
 desktop.addEventListener('change',measure);measure();
});
document.addEventListener('DOMContentLoaded',()=>{
 const name=document.querySelector('#layout-sidebar>.header .username')?.textContent.trim();
 const quota=document.querySelector('#quotadisplay');
 if(!name||!quota)return;
 const label=document.createElement('span');
 label.className='wd-quota-name';
 label.textContent=label.title=name;
 quota.prepend(label);
});

window.addEventListener('load',()=>{
 const rc=window.rcmail,list=rc?.message_list,area=document.querySelector('#layout-content');
 const mark=area?.querySelector('.header a.markmessage'),source=mark?.closest('#toolbar-menu,#mailtoolbar');
 if(!list||!source||!window.UI?.popup_init||!document.querySelector('#messagelist'))return;
 const bar=document.createElement('div'),center=document.createElement('div');
 bar.id='wd-reader-actions';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label',wdT('message_actions'));
 center.className='wd-reader-center';
 const arrow=(next)=>{
   const b=document.createElement('button');
   b.type='button';b.title=next?wdT('next_message'):wdT('prev_message');
   b.setAttribute('aria-label',b.title);
   b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="'+(next?'M9 5l7 7-7 7':'M15 5l-7 7 7 7')+'"/></svg>';
   b.onclick=()=>{
     if(rc.busy||!list.get_single_selection())return;
     const uid=next?list.get_next():list.get_prev();
     if(uid)list.select(uid);
     else{rc.env.list_uid=next?'FIRST':'LAST';rc.command(next?'nextpage':'previouspage')}
   };
   return b;
 };
 const prev=arrow(false),next=arrow(true),items=[];
 bar.append(prev,center,next);area.append(bar);
 const icons={'reply':'f3e5','reply-all':'f122',forward:'f064',delete:'f2ed',archive:'f187',junk:'f7e4',notjunk:'f2ea',markmessage:'f02b',more:'f141',dropdown:'f0d7'};
 for(const a of source.querySelectorAll('a')){
   const key=Object.keys(icons).find(k=>a.classList.contains(k));
   if(!key||a.closest('.popupmenu')&&a.closest('.popupmenu')!==source||a.matches('.inline,.attachment,.bounce,.all,.list'))continue;
   const b=document.createElement('button'),icon=document.createElement('i'),label=document.createElement('span');
   b.type='button';b.className='wda-'+key;
   b.title=label.textContent=a.textContent.trim();b.setAttribute('aria-label',b.title);
   icon.setAttribute('aria-hidden','true');icon.textContent=String.fromCodePoint(parseInt(icons[key],16));
   b.append(icon,label);center.append(b);
   if(a.dataset.popup){
     b.dataset.popup=a.dataset.popup;b.dataset.popupPos='top';UI.popup_init(b);
     // Roundcube uses the menu's current owner to detect outside clicks.
     window.jQuery([a,b]).on('show.bs.popover',function(){
       window.jQuery(document.getElementById(a.dataset.popup)).data('button',this);
     });
   }else b.onclick=()=>{if(!a.classList.contains('disabled')&&!rc.busy)a.click()};
   items.push([a,b]);
 }
 const sync=()=>{
   const one=list.get_single_selection();
   bar.hidden=!one;
   if(!one)return;
   prev.disabled=!list.get_prev()&&!(rc.env.current_page>1);
   next.disabled=!list.get_next()&&!(rc.env.current_page<rc.env.pagecount);
   for(const [a,b] of items){
     b.disabled=a.classList.contains('disabled')||a.getAttribute('aria-disabled')==='true';
     b.hidden=!a.offsetWidth||a.hidden||a.style.display==='none'||a.classList.contains('hidden')||getComputedStyle(a).display==='none';
   }
 };
 let pending;
 function update(){cancelAnimationFrame(pending);pending=requestAnimationFrame(sync)}
 new MutationObserver(update).observe(source,{attributes:true,subtree:true,attributeFilter:['class','style','aria-disabled','hidden']});
 list.addEventListener('select',update);rc.addEventListener('listupdate',update);
 window.addEventListener('resize',update);sync();
});

window.addEventListener('load',()=>{
 const rc=window.rcmail;
 if(!rc||window!==top)return;
 const contacts=document.querySelector('#taskmenu a.contacts,#taskmenu a.addressbook');
 if(contacts){
   const link=document.createElement('a');
   link.className='wd-folders';link.href=rc.url('settings/folders');
   link.title=wdT('manage_folders');link.innerHTML='<span class="inner">'+wdT('folders')+'</span>';
   if(rc.env.task==='settings'&&rc.env.action==='folders')link.setAttribute('aria-current','page');
   contacts.after(link);
   const admin=document.querySelector('#taskmenu a.wd-admin');
   if(admin)link.after(admin);
 }
 const bar=document.querySelector('#wd-reader-actions');
 if(!bar)return;
 const area=bar.parentElement,list=rc.message_list,open=rc.open_compose_step;
 const slot=document.createElement('div'), states=new WeakMap();
 slot.hidden=true;bar.before(slot);
 function layout(){
   const panel=document.getElementById('wd-dock'),state=states.get(panel);
   if(!state){slot.hidden=true;return}
   const bounds=area.getBoundingClientRect(),edge=bar.getBoundingClientRect().top;
   const available=edge-bounds.top-58;
   const same=state.box===rc.env.mailbox&&state.uid===list.get_single_selection();
   if(!same)state.inline=false;
   const fits=same&&bounds.width>=480&&available>=490&&innerWidth>=1050;
   const inline=fits&&state.inline&&!panel.matches('.mini,.large');
   const btn=state.button;
   btn.hidden=!fits||panel.matches('.mini,.large');
   btn.title=inline?wdT('float_window'):wdT('dock_under');
   btn.setAttribute('aria-label',btn.title);
   btn.textContent=inline?'↗':'↙';
   slot.hidden=!inline;
   panel.classList.toggle('wd-inline',inline);
   if(!inline)return;
   const height=Math.min(515,Math.max(345,Math.round(available*.6)));
   slot.style.flex='0 0 '+height+'px';
   panel.style.setProperty('--editor-height',height+'px');
   panel.style.setProperty('--editor-left',bounds.left+7+'px');
   panel.style.setProperty('--editor-width',bounds.width-14+'px');
   panel.style.setProperty('--editor-bottom',innerHeight-edge+5+'px');
 }
 rc.open_compose_step=function(params){
   const old=document.getElementById('wd-dock'),uid=list.get_single_selection();
   const result=open.apply(this,arguments),panel=document.getElementById('wd-dock');
   if(panel&&panel!==old&&uid&&(params?._reply_uid||params?._forward_uid)){
     const button=document.createElement('button');
     button.type='button';
     const state={button,uid,box:rc.env.mailbox,inline:true};
     states.set(panel,state);
     panel.querySelector('header button').before(button);
     button.onclick=()=>{state.inline=!state.inline};
     panel.querySelector('header').addEventListener('click',layout);
   }
   layout();
   return result;
 };
 new MutationObserver(layout).observe(document.body,{childList:true});
 const resize=new ResizeObserver(layout);resize.observe(area);resize.observe(bar);
 list.addEventListener('select',layout);
 window.addEventListener('resize',layout);
});
